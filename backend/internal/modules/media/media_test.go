package media

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/filestore"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/auth"
)

func tinyPNG(t *testing.T) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.RGBA{R: 30, G: 120, B: 220, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestValidateSafeSVG(t *testing.T) {
	good := `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><linearGradient id="g"><stop offset="0%" stop-color="#fff"/></linearGradient></defs><rect width="200" height="100" fill="url(#g)"/><text x="10" y="50">DNS</text></svg>`
	if err := validateSafeSVG([]byte(good)); err != nil {
		t.Fatalf("valid svg rejected: %v", err)
	}

	badCases := []string{
		`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
		`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="10" height="10"/></svg>`,
		`<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><text>x</text></a></svg>`,
		`<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.test/x.png"/></svg>`,
		`<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject></svg>`,
		`<svg xmlns="http://www.w3.org/2000/svg"><style>@import url("https://evil.test/a.css");</style></svg>`,
		`<html><body>not svg</body></html>`,
	}
	for _, tc := range badCases {
		if err := validateSafeSVG([]byte(tc)); err == nil {
			t.Errorf("unsafe svg was accepted: %s", tc)
		}
	}
}

func TestUploadAndServeMedia(t *testing.T) {
	pool := dbtest.New(t)
	ctx := t.Context()
	userID := dbtest.User(t, sqlc.New(pool), "media@example.com")
	svc := NewService(pool, filestore.Store{Dir: t.TempDir()})

	// Upload PNG via data URI base64.
	pngBytes := tinyPNG(t)
	up, err := svc.Upload(ctx, userID, UploadInput{
		Alt:        "نمودار معماری",
		DataBase64: "data:image/png;base64," + base64.StdEncoding.EncodeToString(pngBytes),
	})
	if err != nil {
		t.Fatalf("upload png: %v", err)
	}
	if up.MimeType != "image/png" || up.Bytes != len(pngBytes) || !strings.HasPrefix(up.URL, "/api/media/") || !strings.Contains(up.Markdown, up.URL) {
		t.Fatalf("unexpected png upload result: %+v", up)
	}

	// Upload safe SVG directly.
	svgUp, err := svc.Upload(ctx, userID, UploadInput{
		Alt: "دیاگرام ساده",
		SVG: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="#eee"/></svg>`,
	})
	if err != nil {
		t.Fatalf("upload svg: %v", err)
	}
	if svgUp.MimeType != "image/svg+xml" {
		t.Fatalf("expected image/svg+xml, got %s", svgUp.MimeType)
	}

	// Reject unsafe SVG.
	if _, err := svc.Upload(ctx, userID, UploadInput{
		Alt: "بدافزار",
		SVG: `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`,
	}); err == nil {
		t.Fatal("unsafe svg accepted")
	}

	// Serve via HTTP handler: unauthenticated rejected, authenticated served with security headers.
	authSvc, err := auth.NewService(sqlc.New(pool), time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	_, sessionToken, err := authSvc.Register(ctx, "viewer@example.com", "strongpass123", "Viewer")
	if err != nil {
		t.Fatal(err)
	}
	r := chi.NewRouter()
	r.With(auth.Middleware(authSvc)).Get("/api/media/{mediaId}", ServeHandler(svc))

	anonReq := httptest.NewRequest(http.MethodGet, up.URL, nil)
	anonRec := httptest.NewRecorder()
	r.ServeHTTP(anonRec, anonReq)
	if anonRec.Code != http.StatusUnauthorized {
		t.Fatalf("anonymous media request = %d, want 401", anonRec.Code)
	}

	authReq := httptest.NewRequest(http.MethodGet, svgUp.URL, nil)
	authReq.AddCookie(&http.Cookie{Name: auth.CookieName, Value: sessionToken})
	authRec := httptest.NewRecorder()
	r.ServeHTTP(authRec, authReq)
	if authRec.Code != http.StatusOK || authRec.Header().Get("Content-Type") != "image/svg+xml" ||
		!strings.Contains(authRec.Header().Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("authenticated svg serve: code=%d ct=%q csp=%q", authRec.Code, authRec.Header().Get("Content-Type"), authRec.Header().Get("Content-Security-Policy"))
	}

	// Oversized raster PNG (> MaxImageDim) is automatically downscaled and compressed under MaxStoredBytes.
	bigImg := image.NewRGBA(image.Rect(0, 0, 1800, 1000))
	for y := 0; y < 1000; y++ {
		for x := 0; x < 1800; x++ {
			bigImg.Set(x, y, color.RGBA{R: uint8((x * 3) % 255), G: uint8((y * 5) % 255), B: uint8((x + y) % 255), A: 255})
		}
	}
	var bigBuf bytes.Buffer
	if err := png.Encode(&bigBuf, bigImg); err != nil {
		t.Fatal(err)
	}
	optUp, err := svc.Upload(ctx, userID, UploadInput{
		Alt:        "تصویر بزرگ بهینه‌شده",
		DataBase64: base64.StdEncoding.EncodeToString(bigBuf.Bytes()),
	})
	if err != nil {
		t.Fatalf("upload oversized png: %v", err)
	}
	if optUp.Bytes > MaxStoredBytes || optUp.MimeType != "image/jpeg" {
		t.Fatalf("expected compressed jpeg <= %d bytes, got %s %d bytes", MaxStoredBytes, optUp.MimeType, optUp.Bytes)
	}

	// Oversized SVG (> MaxSVGBytes) is rejected.
	hugeSVG := `<svg xmlns="http://www.w3.org/2000/svg">` + strings.Repeat(`<rect width="1" height="1"/>`, 10000) + `</svg>`
	if _, err := svc.Upload(ctx, userID, UploadInput{Alt: "SVG خیلی بزرگ", SVG: hugeSVG}); err == nil {
		t.Fatal("oversized svg was accepted")
	}
}
