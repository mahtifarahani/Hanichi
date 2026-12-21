package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

const CookieName = "hn_session"

// newToken returns a random session token and the hash stored in the database.
func newToken() (raw string, hash []byte, err error) {
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return "", nil, err
	}
	raw = base64.RawURLEncoding.EncodeToString(b)
	return raw, hashToken(raw), nil
}

func hashToken(raw string) []byte {
	sum := sha256.Sum256([]byte(raw))
	return sum[:]
}

// Cookies builds the Set-Cookie header values for the session cookie.
type Cookies struct {
	Secure bool
	TTL    time.Duration
}

func (c Cookies) set(token string) string {
	return (&http.Cookie{
		Name:     CookieName,
		Value:    token,
		Path:     "/",
		MaxAge:   int(c.TTL.Seconds()),
		HttpOnly: true,
		Secure:   c.Secure,
		SameSite: http.SameSiteLaxMode,
	}).String()
}

func (c Cookies) clear() string {
	return (&http.Cookie{
		Name:     CookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   c.Secure,
		SameSite: http.SameSiteLaxMode,
	}).String()
}

type ctxKey struct{}

type requestAuth struct {
	token     string
	user      *User
	sessionID uuid.UUID
	ip        string
	userAgent string
}

// maxUserAgent matches the sessions.user_agent and admin_audit_logs.user_agent limits (characters).
const maxUserAgent = 300

// Middleware resolves the session cookie into a user on the request context and records the
// client IP and User-Agent there (see ClientInfo). It never rejects a request; handlers decide
// whether a user is required. It runs after chi's RealIP, so RemoteAddr is the client address.
func Middleware(svc *Service) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ra := &requestAuth{ip: clientIP(r.RemoteAddr), userAgent: truncateUserAgent(r.UserAgent())}
			if c, err := r.Cookie(CookieName); err == nil && c.Value != "" {
				ra.token = c.Value
				if u, sess, err := svc.sessionByToken(r.Context(), c.Value); err == nil {
					ra.user = &u
					ra.sessionID = sess.id
					svc.touchSession(r.Context(), c.Value, sess)
				}
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, ra)))
		})
	}
}

// clientIP extracts a bare IP from RemoteAddr ("1.2.3.4:5678", "[::1]:80" or, after RealIP, "1.2.3.4").
// It returns "" when the address is not an IP.
func clientIP(remoteAddr string) string {
	host := remoteAddr
	if h, _, err := net.SplitHostPort(remoteAddr); err == nil {
		host = h
	}
	addr, err := netip.ParseAddr(strings.TrimSpace(host))
	if err != nil {
		return ""
	}
	return addr.Unmap().WithZone("").String()
}

// truncateUserAgent keeps at most maxUserAgent characters of valid UTF-8.
func truncateUserAgent(ua string) string {
	ua = strings.ToValidUTF8(strings.TrimSpace(ua), "")
	if utf8.RuneCountInString(ua) <= maxUserAgent {
		return ua
	}
	runes := []rune(ua)
	return string(runes[:maxUserAgent])
}

// ClientInfo returns the client IP ("" when unknown) and the truncated User-Agent of the request.
func ClientInfo(ctx context.Context) (ip, userAgent string) {
	ra, _ := ctx.Value(ctxKey{}).(*requestAuth)
	if ra == nil {
		return "", ""
	}
	return ra.ip, ra.userAgent
}

// CurrentSessionID returns the public id of the signed-in session, if any.
func CurrentSessionID(ctx context.Context) (uuid.UUID, bool) {
	ra, _ := ctx.Value(ctxKey{}).(*requestAuth)
	if ra == nil || ra.user == nil {
		return uuid.Nil, false
	}
	return ra.sessionID, true
}

// CurrentUser returns the signed-in user, if any.
func CurrentUser(ctx context.Context) (User, bool) {
	ra, _ := ctx.Value(ctxKey{}).(*requestAuth)
	if ra == nil || ra.user == nil {
		return User{}, false
	}
	return *ra.user, true
}

func currentToken(ctx context.Context) string {
	ra, _ := ctx.Value(ctxKey{}).(*requestAuth)
	if ra == nil {
		return ""
	}
	return ra.token
}
