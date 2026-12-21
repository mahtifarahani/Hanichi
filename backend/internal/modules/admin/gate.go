package admin

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"path"
	"strings"

	"github.com/go-chi/chi/v5/middleware"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/auth"
)

// Gate guards /api/admin/*: it must run after auth.Middleware and before request validation, so
// anonymous callers and learners learn nothing about the admin API's shape.
//   - no session → 401 unauthorized; a learner (role user) → 403 forbidden
//   - unsafe methods need a same-origin browser request: a foreign Origin or a cross-site
//     Sec-Fetch-Site is always 403 csrf_rejected
//   - every response is no-store and nosniff
func Gate(publicBaseURL string, cookieSecure bool) func(http.Handler) http.Handler {
	publicHost := ""
	if u, err := url.Parse(publicBaseURL); err == nil {
		publicHost = strings.ToLower(u.Host)
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !isAdminPath(r.URL.Path) {
				next.ServeHTTP(w, r)
				return
			}
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("X-Content-Type-Options", "nosniff")
			user, ok := auth.CurrentUser(r.Context())
			if !ok {
				writeGateError(w, errUnauthorized)
				return
			}
			if !IsStaff(user.Role) {
				writeGateError(w, errForbidden)
				return
			}
			if unsafeMethod(r.Method) && !sameOrigin(r, publicHost, cookieSecure) {
				writeGateError(w, errCSRF)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

var errCSRF = newError(http.StatusForbidden, "csrf_rejected", "درخواست از مبدأ نامعتبر رد شد.")

func isAdminPath(p string) bool {
	p = path.Clean("/" + p)
	return p == "/api/admin" || strings.HasPrefix(p, "/api/admin/")
}

func unsafeMethod(m string) bool {
	switch m {
	case http.MethodGet, http.MethodHead, http.MethodOptions:
		return false
	default:
		return true
	}
}

// sameOrigin accepts a request whose Origin is the public site (or this request's own host, or a
// localhost dev server when cookies are not Secure), or, without Origin, whose Sec-Fetch-Site is
// same-origin or none. Requests with neither header come from non-browser clients, which cannot
// ride on a victim's cookie, and are accepted.
func sameOrigin(r *http.Request, publicHost string, cookieSecure bool) bool {
	site := strings.ToLower(strings.TrimSpace(r.Header.Get("Sec-Fetch-Site")))
	if site == "cross-site" || site == "same-site" {
		return false
	}
	if origin := r.Header.Get("Origin"); origin != "" {
		u, err := url.Parse(origin)
		if err != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") {
			return false
		}
		host := strings.ToLower(u.Host)
		if host == publicHost || host == strings.ToLower(r.Host) {
			return true
		}
		if !cookieSecure {
			name := u.Hostname()
			if name == "localhost" {
				return true
			}
			if ip := net.ParseIP(name); ip != nil && ip.IsLoopback() {
				return true
			}
		}
		return false
	}
	return site == "" || site == "same-origin" || site == "none"
}

func writeGateError(w http.ResponseWriter, e *Error) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(e.Status)
	_ = json.NewEncoder(w).Encode(api.Error{Code: e.Code, Message: e.Message})
}

// actorFromContext is the signed-in staff member of a REST request.
func actorFromContext(ctx context.Context) (Actor, error) {
	user, ok := auth.CurrentUser(ctx)
	if !ok {
		return Actor{}, errUnauthorized
	}
	if !IsStaff(user.Role) {
		return Actor{}, errForbidden
	}
	ip, ua := auth.ClientInfo(ctx)
	return Actor{ID: user.ID, Email: user.Email, Role: user.Role, Label: user.Email,
		IP: ip, UserAgent: ua, RequestID: middleware.GetReqID(ctx)}, nil
}
