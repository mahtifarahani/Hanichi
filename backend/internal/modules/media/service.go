// Package media stores and serves images uploaded by users or MCP agents for lessons.
package media

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/xml"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"io"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/filestore"
)

const (
	MaxUploadBytes  = 4 << 20   // 4 MiB max raw input before server-side optimization
	MaxStoredBytes  = 500 << 10 // 500 KiB hard cap on stored raster images
	TargetSoftBytes = 250 << 10 // 250 KiB threshold above which PNG/JPEG are re-compressed
	MaxSVGBytes     = 200 << 10 // 200 KiB hard cap on vector SVG diagrams
	MaxImageDim     = 1280      // max width/height in pixels for lesson illustrations
	maxAltRunes     = 300
)

type ValidationError struct{ Message string }

func (e *ValidationError) Error() string       { return e.Message }
func (e *ValidationError) ToolMessage() string { return e.Message }

var (
	errImageInput = &ValidationError{"تصویر معتبر نیست. فرمت‌های مجاز: PNG، JPEG، WebP (حداکثر ۵۰۰ کیلوبایت پس از بهینه‌سازی؛ ورودی خام حداکثر ۴ مگابایت) یا SVG امن (حداکثر ۲۰۰ کیلوبایت)."}
	errImageLarge = &ValidationError{"حجم تصویر بیش از حد مجاز است (حداکثر ۵۰۰ کیلوبایت برای تصویر رستر و ۲۰۰ کیلوبایت برای SVG). ابعاد یا کیفیت تصویر را کاهش دهید."}
	errSVGUnsafe  = &ValidationError{"کد SVG شامل تگ یا ویژگی غیرامن (مانند script، event handler یا لینک بیرونی) است."}
	errAltInvalid = &ValidationError{"متن توضیحی تصویر (alt) باید بین ۱ تا ۳۰۰ نویسه باشد."}
)

type Service struct {
	pool  *pgxpool.Pool
	q     *sqlc.Queries
	store filestore.Store
}

func NewService(pool *pgxpool.Pool, store filestore.Store) *Service {
	return &Service{pool: pool, q: sqlc.New(pool), store: store}
}

type UploadInput struct {
	ProjectID  *uuid.UUID
	Alt        string
	DataBase64 string
	SVG        string
	MimeType   string
}

type Uploaded struct {
	ID       uuid.UUID `json:"id"`
	URL      string    `json:"url"`
	Markdown string    `json:"markdown"`
	MimeType string    `json:"mimeType"`
	Bytes    int       `json:"bytes"`
}

// Upload validates, optimizes (resizing/compressing oversized raster images), stores,
// and registers a lesson image (PNG, JPEG, WebP, or safe SVG).
func (s *Service) Upload(ctx context.Context, userID uuid.UUID, in UploadInput) (Uploaded, error) {
	alt := strings.TrimSpace(in.Alt)
	if alt == "" || utf8.RuneCountInString(alt) > maxAltRunes || strings.ContainsAny(alt, "\x00\r\n") {
		return Uploaded{}, errAltInvalid
	}

	var raw []byte
	var err error
	hasSVG := strings.TrimSpace(in.SVG) != ""
	hasB64 := strings.TrimSpace(in.DataBase64) != ""
	if hasSVG == hasB64 {
		return Uploaded{}, errImageInput
	}
	if hasSVG {
		raw = []byte(strings.TrimSpace(in.SVG))
	} else {
		raw, err = decodeBase64Payload(in.DataBase64)
		if err != nil {
			return Uploaded{}, err
		}
	}

	raw, mimeType, ext, err := detectOptimizeAndValidate(raw, hasSVG, strings.TrimSpace(in.MimeType))
	if err != nil {
		return Uploaded{}, err
	}

	if in.ProjectID != nil {
		if _, err := s.q.GetProjectGoal(ctx, sqlc.GetProjectGoalParams{ID: *in.ProjectID, UserID: userID}); err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return Uploaded{}, &ValidationError{"پروژهٔ انتخاب‌شده پیدا نشد."}
			}
			return Uploaded{}, err
		}
	}

	relPath, err := s.store.SaveImage(userID, ext, bytes.NewReader(raw))
	if err != nil {
		return Uploaded{}, fmt.Errorf("save lesson image: %w", err)
	}

	var projectID pgtype.UUID
	if in.ProjectID != nil {
		projectID = pgtype.UUID{Bytes: *in.ProjectID, Valid: true}
	}
	row, err := s.q.InsertLessonMedia(ctx, sqlc.InsertLessonMediaParams{
		UserID:      userID,
		ProjectID:   projectID,
		MimeType:    mimeType,
		StoragePath: relPath,
		Alt:         alt,
		ByteSize:    int32(len(raw)),
	})
	if err != nil {
		_ = s.store.Remove(relPath)
		return Uploaded{}, err
	}

	mediaURL := "/api/media/" + row.ID.String()
	safeAlt := strings.NewReplacer("[", "(", "]", ")").Replace(alt)
	return Uploaded{
		ID:       row.ID,
		URL:      mediaURL,
		Markdown: fmt.Sprintf("![%s](%s)", safeAlt, mediaURL),
		MimeType: row.MimeType,
		Bytes:    int(row.ByteSize),
	}, nil
}

type StoredFile struct {
	Path     string
	MimeType string
	ModTime  time.Time
}

func (s *Service) Lookup(ctx context.Context, mediaID uuid.UUID) (StoredFile, error) {
	row, err := s.q.GetLessonMedia(ctx, mediaID)
	if err != nil {
		return StoredFile{}, err
	}
	full, err := s.store.Path(row.StoragePath)
	if err != nil {
		return StoredFile{}, err
	}
	if _, err := os.Stat(full); err != nil {
		return StoredFile{}, err
	}
	return StoredFile{Path: full, MimeType: row.MimeType, ModTime: row.CreatedAt}, nil
}

func decodeBase64Payload(s string) ([]byte, error) {
	trimmed := strings.TrimSpace(s)
	if strings.HasPrefix(trimmed, "data:") {
		if _, rest, ok := strings.Cut(trimmed, ","); ok {
			trimmed = rest
		}
	}
	if len(trimmed) > (MaxUploadBytes*4)/3+1024 {
		return nil, errImageLarge
	}
	cleaned := strings.Map(func(r rune) rune {
		if r == '\n' || r == '\r' || r == ' ' || r == '\t' {
			return -1
		}
		return r
	}, trimmed)
	raw, err := base64.StdEncoding.DecodeString(cleaned)
	if err != nil {
		raw, err = base64.RawStdEncoding.DecodeString(cleaned)
	}
	if err != nil {
		return nil, errImageInput
	}
	return raw, nil
}

func detectOptimizeAndValidate(raw []byte, forceSVG bool, declaredMime string) ([]byte, string, string, error) {
	if len(raw) == 0 {
		return nil, "", "", errImageInput
	}
	if len(raw) > MaxUploadBytes {
		return nil, "", "", errImageLarge
	}
	if !forceSVG {
		switch {
		case len(raw) >= 8 && bytes.Equal(raw[:8], []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}):
			return optimizeRaster(raw, "image/png", ".png")
		case len(raw) >= 3 && raw[0] == 0xff && raw[1] == 0xd8 && raw[2] == 0xff:
			return optimizeRaster(raw, "image/jpeg", ".jpg")
		case len(raw) >= 12 && bytes.Equal(raw[:4], []byte("RIFF")) && bytes.Equal(raw[8:12], []byte("WEBP")):
			if len(raw) > MaxStoredBytes {
				return nil, "", "", errImageLarge
			}
			return raw, "image/webp", ".webp", nil
		}
	}
	if forceSVG || declaredMime == "image/svg+xml" || looksLikeSVG(raw) {
		if len(raw) > MaxSVGBytes {
			return nil, "", "", errImageLarge
		}
		if err := validateSafeSVG(raw); err != nil {
			return nil, "", "", err
		}
		return raw, "image/svg+xml", ".svg", nil
	}
	return nil, "", "", errImageInput
}

// optimizeRaster downscales images larger than MaxImageDim and re-compresses heavy PNG/JPEG
// images so stored lesson visuals stay fast and lightweight (<= MaxStoredBytes).
func optimizeRaster(raw []byte, origMime, origExt string) ([]byte, string, string, error) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > 8192 || cfg.Height > 8192 {
		return nil, "", "", errImageInput
	}
	needsResize := cfg.Width > MaxImageDim || cfg.Height > MaxImageDim
	if !needsResize && len(raw) <= TargetSoftBytes {
		return raw, origMime, origExt, nil
	}

	var img image.Image
	if origMime == "image/png" {
		img, err = png.Decode(bytes.NewReader(raw))
	} else {
		img, err = jpeg.Decode(bytes.NewReader(raw))
	}
	if err != nil {
		return nil, "", "", errImageInput
	}

	if needsResize {
		img = downscaleBilinear(img, MaxImageDim)
	}

	best, bestMime, bestExt := raw, origMime, origExt
	// For opaque images (or JPEGs), JPEG compression dramatically cuts file size with crisp quality.
	if origMime == "image/jpeg" || !imageHasTransparency(img) {
		for _, q := range []int{82, 74, 65} {
			var buf bytes.Buffer
			if err := jpeg.Encode(&buf, img, &jpeg.Options{Quality: q}); err == nil {
				if buf.Len() < len(best) || needsResize {
					best, bestMime, bestExt = buf.Bytes(), "image/jpeg", ".jpg"
					needsResize = false
				}
				if len(best) <= MaxStoredBytes {
					break
				}
			}
		}
	} else {
		var buf bytes.Buffer
		enc := png.Encoder{CompressionLevel: png.BestCompression}
		if err := enc.Encode(&buf, img); err == nil && (buf.Len() < len(best) || needsResize) {
			best, bestMime, bestExt = buf.Bytes(), "image/png", ".png"
		}
	}

	if len(best) > MaxStoredBytes {
		return nil, "", "", errImageLarge
	}
	return best, bestMime, bestExt, nil
}

func imageHasTransparency(img image.Image) bool {
	if o, ok := img.(interface{ Opaque() bool }); ok {
		return !o.Opaque()
	}
	b := img.Bounds()
	// Sample grid to check for alpha < 255.
	stepX := max(1, b.Dx()/64)
	stepY := max(1, b.Dy()/64)
	for y := b.Min.Y; y < b.Max.Y; y += stepY {
		for x := b.Min.X; x < b.Max.X; x += stepX {
			_, _, _, a := img.At(x, y).RGBA()
			if a < 0xffff {
				return true
			}
		}
	}
	return false
}

func downscaleBilinear(src image.Image, maxDim int) *image.RGBA {
	sb := src.Bounds()
	sw, sh := sb.Dx(), sb.Dy()
	var dw, dh int
	if sw >= sh {
		dw = maxDim
		dh = max(1, (sh*maxDim+sw/2)/sw)
	} else {
		dh = maxDim
		dw = max(1, (sw*maxDim+sh/2)/sh)
	}
	dst := image.NewRGBA(image.Rect(0, 0, dw, dh))
	scaleX := float64(sw) / float64(dw)
	scaleY := float64(sh) / float64(dh)
	for y := range dh {
		sy := (float64(y)+0.5)*scaleY - 0.5
		y0 := max(0, min(sh-1, int(sy)))
		y1 := min(sh-1, y0+1)
		fy := max(0.0, sy-float64(y0))
		for x := range dw {
			sx := (float64(x)+0.5)*scaleX - 0.5
			x0 := max(0, min(sw-1, int(sx)))
			x1 := min(sw-1, x0+1)
			fx := max(0.0, sx-float64(x0))

			r00, g00, b00, a00 := src.At(sb.Min.X+x0, sb.Min.Y+y0).RGBA()
			r10, g10, b10, a10 := src.At(sb.Min.X+x1, sb.Min.Y+y0).RGBA()
			r01, g01, b01, a01 := src.At(sb.Min.X+x0, sb.Min.Y+y1).RGBA()
			r11, g11, b11, a11 := src.At(sb.Min.X+x1, sb.Min.Y+y1).RGBA()

			blend := func(c00, c10, c01, c11 uint32) uint8 {
				top := float64(c00)*(1-fx) + float64(c10)*fx
				bot := float64(c01)*(1-fx) + float64(c11)*fx
				v := (top*(1-fy) + bot*fy) / 257.0
				if v < 0 {
					return 0
				}
				if v > 255 {
					return 255
				}
				return uint8(v + 0.5)
			}
			dst.SetRGBA(x, y, color.RGBA{
				R: blend(r00, r10, r01, r11),
				G: blend(g00, g10, g01, g11),
				B: blend(b00, b10, b01, b11),
				A: blend(a00, a10, a01, a11),
			})
		}
	}
	return dst
}

func looksLikeSVG(raw []byte) bool {
	trimmed := bytes.TrimSpace(raw)
	return bytes.HasPrefix(trimmed, []byte("<svg")) ||
		(bytes.HasPrefix(trimmed, []byte("<?xml")) && bytes.Contains(trimmed[:min(len(trimmed), 512)], []byte("<svg")))
}

var forbiddenSVGElements = map[string]bool{
	"script":        true,
	"foreignobject": true,
	"iframe":        true,
	"object":        true,
	"embed":         true,
	"applet":        true,
	"link":          true,
	"meta":          true,
	"base":          true,
	"form":          true,
	"input":         true,
	"audio":         true,
	"video":         true,
	"set":           true,
}

var unsafeStyleRe = regexp.MustCompile(`(?i)(@import|javascript:|vbscript:|expression\s*\(|url\s*\(\s*['"]?\s*(?:https?:|//|data:))`)

func validateSafeSVG(raw []byte) error {
	if bytes.ContainsRune(raw, 0) || !utf8.Valid(raw) {
		return errSVGUnsafe
	}
	dec := xml.NewDecoder(bytes.NewReader(raw))
	dec.Strict = true
	seenRoot := false
	inStyle := false
	for {
		tok, err := dec.Token()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return errImageInput
		}
		switch t := tok.(type) {
		case xml.Directive:
			// Reject <!ENTITY / <!DOCTYPE XXE payloads.
			if bytes.Contains(bytes.ToLower(t), []byte("entity")) {
				return errSVGUnsafe
			}
		case xml.StartElement:
			name := strings.ToLower(t.Name.Local)
			if !seenRoot {
				if name != "svg" {
					return errImageInput
				}
				seenRoot = true
			}
			if forbiddenSVGElements[name] {
				return errSVGUnsafe
			}
			if name == "style" {
				inStyle = true
			}
			for _, attr := range t.Attr {
				attrName := strings.ToLower(attr.Name.Local)
				attrVal := strings.TrimSpace(attr.Value)
				lowerVal := strings.ToLower(attrVal)
				if strings.HasPrefix(attrName, "on") {
					return errSVGUnsafe
				}
				if strings.Contains(lowerVal, "javascript:") || strings.Contains(lowerVal, "vbscript:") || strings.Contains(lowerVal, "data:text/html") {
					return errSVGUnsafe
				}
				if attrName == "href" || attrName == "src" || attrName == "action" {
					if attrVal != "" && !strings.HasPrefix(attrVal, "#") {
						return errSVGUnsafe
					}
				}
				if attrName == "style" && unsafeStyleRe.MatchString(attrVal) {
					return errSVGUnsafe
				}
			}
		case xml.EndElement:
			if strings.ToLower(t.Name.Local) == "style" {
				inStyle = false
			}
		case xml.CharData:
			if inStyle && unsafeStyleRe.Match(t) {
				return errSVGUnsafe
			}
		}
	}
	if !seenRoot {
		return errImageInput
	}
	return nil
}
