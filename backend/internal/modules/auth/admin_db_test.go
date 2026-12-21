package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

// testEmail returns a fresh address on a reserved test domain.
func testEmail() string {
	return "u" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
}

// withClient puts a client IP and User-Agent on ctx the way Middleware does.
func withClient(ctx context.Context, ip, ua string) context.Context {
	return context.WithValue(ctx, ctxKey{}, &requestAuth{ip: ip, userAgent: ua})
}

func newDBService(t *testing.T) (*pgxpool.Pool, *Service, context.Context) {
	t.Helper()
	pool := dbtest.New(t)
	svc, err := NewService(sqlc.New(pool), time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	t.Cleanup(cancel)
	return pool, svc, ctx
}

func pgCode(err error) (code, msg string) {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code, pgErr.Message
	}
	return "", ""
}

func TestLoginThrottleSuspensionAndSessionInfo(t *testing.T) {
	pool, svc, ctx := newDBService(t)
	email, password := testEmail(), "password-123"
	u, _, err := svc.Register(ctx, email, "Learner", password)
	if err != nil {
		t.Fatal(err)
	}
	if u.Role != RoleUser {
		t.Fatalf("role = %q", u.Role)
	}
	cctx := withClient(ctx, "203.0.113.7", "test-agent/1.0")

	// A correct login records ip, user agent and last_login_at.
	if _, _, err := svc.Login(cctx, email, password); err != nil {
		t.Fatal(err)
	}
	var ip, ua string
	if err := pool.QueryRow(ctx, `SELECT host(ip), user_agent FROM sessions WHERE user_id = $1 AND ip IS NOT NULL`, u.ID).Scan(&ip, &ua); err != nil {
		t.Fatal(err)
	}
	if ip != "203.0.113.7" || ua != "test-agent/1.0" {
		t.Fatalf("session ip=%q ua=%q", ip, ua)
	}
	var lastLogin *time.Time
	if err := pool.QueryRow(ctx, `SELECT last_login_at FROM users WHERE id = $1`, u.ID).Scan(&lastLogin); err != nil || lastLogin == nil {
		t.Fatalf("last_login_at = %v, %v", lastLogin, err)
	}

	// Ten failures block the email, even for the right password.
	for i := 0; i < maxEmailLoginFailure; i++ {
		if _, _, err := svc.Login(cctx, email, "wrong-password"); !errors.Is(err, ErrInvalidCredentials) {
			t.Fatalf("attempt %d: %v", i, err)
		}
	}
	if _, _, err := svc.Login(cctx, email, password); !errors.Is(err, ErrRateLimited) {
		t.Fatalf("blocked login: %v", err)
	}
	// Another account behind the same address is not blocked yet.
	other := testEmail()
	if _, _, err := svc.Register(ctx, other, "Other", password); err != nil {
		t.Fatal(err)
	}
	if _, _, err := svc.Login(cctx, other, password); err != nil {
		t.Fatalf("other account: %v", err)
	}
	// The stored key is a hash, never the address.
	var plain int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM login_attempts WHERE key LIKE '%' || $1 || '%'`, email).Scan(&plain); err != nil || plain != 0 {
		t.Fatalf("plain email keys = %d, %v", plain, err)
	}

	// Unblock, then suspend: the right password reports the suspension, a wrong one does not.
	if _, err := pool.Exec(ctx, `DELETE FROM login_attempts`); err != nil {
		t.Fatal(err)
	}
	_, token, err := svc.Login(cctx, email, password)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE users SET suspended_at = now(), suspended_reason = 'test' WHERE id = $1`, u.ID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := svc.Login(cctx, email, password); !errors.Is(err, ErrAccountSuspended) {
		t.Fatalf("suspended login: %v", err)
	}
	if _, _, err := svc.Login(cctx, email, "wrong-password"); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("suspended wrong password: %v", err)
	}
	if _, err := svc.UserByToken(ctx, token); !errors.Is(err, ErrNoSession) {
		t.Fatalf("suspended session resolved: %v", err)
	}
}

func TestMiddlewareRecordsClientAndTouchesSession(t *testing.T) {
	pool, svc, ctx := newDBService(t)
	u, token, err := svc.Register(ctx, testEmail(), "Learner", "password-123")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE sessions SET last_seen_at = now() - interval '1 hour' WHERE user_id = $1`, u.ID); err != nil {
		t.Fatal(err)
	}
	var gotIP, gotUA string
	var gotSession uuid.UUID
	h := Middleware(svc)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotIP, gotUA = ClientInfo(r.Context())
		gotSession, _ = CurrentSessionID(r.Context())
	}))
	req := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	req.RemoteAddr = "[2001:db8::1]:4567"
	req.Header.Set("User-Agent", strings.Repeat("a", 400))
	req.AddCookie(&http.Cookie{Name: CookieName, Value: token})
	h.ServeHTTP(httptest.NewRecorder(), req)

	if gotIP != "2001:db8::1" || len(gotUA) != maxUserAgent {
		t.Fatalf("ip=%q ua len=%d", gotIP, len(gotUA))
	}
	var sessionID uuid.UUID
	var lastSeen time.Time
	if err := pool.QueryRow(ctx, `SELECT id, last_seen_at FROM sessions WHERE user_id = $1`, u.ID).Scan(&sessionID, &lastSeen); err != nil {
		t.Fatal(err)
	}
	if gotSession != sessionID {
		t.Fatalf("session id = %v, want %v", gotSession, sessionID)
	}
	if time.Since(lastSeen) > time.Minute {
		t.Fatalf("last_seen_at not refreshed: %v", lastSeen)
	}
}

func TestLastSuperAdminIsKept(t *testing.T) {
	pool, svc, ctx := newDBService(t)
	a, _, err := svc.Register(ctx, testEmail(), "A", "password-123")
	if err != nil {
		t.Fatal(err)
	}
	b, _, err := svc.Register(ctx, testEmail(), "B", "password-123")
	if err != nil {
		t.Fatal(err)
	}
	exec := func(sql string, args ...any) error {
		_, err := pool.Exec(ctx, sql, args...)
		return err
	}
	wantLast := func(err error) {
		t.Helper()
		if code, msg := pgCode(err); code != "23514" || msg != "last_super_admin" {
			t.Fatalf("err = %v", err)
		}
	}
	// Without any super admin, roles change freely.
	if err := exec(`UPDATE users SET role = 'admin' WHERE id = $1`, b.ID); err != nil {
		t.Fatal(err)
	}
	if err := exec(`UPDATE users SET role = 'super_admin' WHERE id = $1`, a.ID); err != nil {
		t.Fatal(err)
	}
	wantLast(exec(`UPDATE users SET role = 'admin' WHERE id = $1`, a.ID))
	wantLast(exec(`UPDATE users SET suspended_at = now(), suspended_reason = 'x' WHERE id = $1`, a.ID))
	wantLast(exec(`DELETE FROM users WHERE id = $1`, a.ID))
	// With a second active super admin the first may step down.
	if err := exec(`UPDATE users SET role = 'super_admin' WHERE id = $1`, b.ID); err != nil {
		t.Fatal(err)
	}
	if err := exec(`UPDATE users SET role = 'user' WHERE id = $1`, a.ID); err != nil {
		t.Fatal(err)
	}
	// A swap inside one transaction is fine: the check is deferred to commit.
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE users SET role = 'user' WHERE id = $1`, b.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `UPDATE users SET role = 'super_admin' WHERE id = $1`, a.ID); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(ctx); err != nil {
		t.Fatalf("swap: %v", err)
	}
	// Suspension needs a reason and vice versa.
	if code, _ := pgCode(exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, b.ID)); code != "23514" {
		t.Fatalf("suspension without reason accepted (%s)", code)
	}
}

func TestAuditLogIsAppendOnly(t *testing.T) {
	pool, _, ctx := newDBService(t)
	q := sqlc.New(pool)
	row, err := q.AdminInsertAuditLog(ctx, sqlc.AdminInsertAuditLogParams{
		ActorLabel: "test", Action: "test.action", TargetType: "user", Details: []byte(`{"k":"v"}`), Ip: "198.51.100.4",
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE admin_audit_logs SET action = 'x' WHERE id = $1`, row.ID); err == nil {
		t.Fatal("update allowed")
	}
	if _, err := pool.Exec(ctx, `DELETE FROM admin_audit_logs WHERE id = $1`, row.ID); err == nil {
		t.Fatal("delete allowed")
	}
	if _, err := pool.Exec(ctx, `TRUNCATE admin_audit_logs`); err == nil {
		t.Fatal("truncate allowed")
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if _, err := tx.Exec(ctx, `SET LOCAL hanichi.audit_purge = 'on'`); err != nil {
		t.Fatal(err)
	}
	tag, err := tx.Exec(ctx, `DELETE FROM admin_audit_logs WHERE id = $1`, row.ID)
	if err != nil || tag.RowsAffected() != 1 {
		t.Fatalf("purge: %v %v", tag, err)
	}
}

func TestBootstrapSuperAdmin(t *testing.T) {
	pool, svc, ctx := newDBService(t)
	a, _, err := svc.Register(ctx, testEmail(), "A", "password-123")
	if err != nil {
		t.Fatal(err)
	}
	b, _, err := svc.Register(ctx, testEmail(), "B", "password-123")
	if err != nil {
		t.Fatal(err)
	}
	// An unknown id is only logged.
	if err := BootstrapSuperAdmin(ctx, pool, uuid.New()); err != nil {
		t.Fatal(err)
	}
	if err := BootstrapSuperAdmin(ctx, pool, a.ID); err != nil {
		t.Fatal(err)
	}
	// Once a super admin exists, the setting does nothing.
	if err := BootstrapSuperAdmin(ctx, pool, b.ID); err != nil {
		t.Fatal(err)
	}
	roles := map[uuid.UUID]string{}
	rows, err := pool.Query(ctx, `SELECT id, role FROM users WHERE id = ANY($1)`, []uuid.UUID{a.ID, b.ID})
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var id uuid.UUID
		var role string
		if err := rows.Scan(&id, &role); err != nil {
			t.Fatal(err)
		}
		roles[id] = role
	}
	if roles[a.ID] != RoleSuperAdmin || roles[b.ID] != RoleUser {
		t.Fatalf("roles = %v", roles)
	}
	var n int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM admin_audit_logs WHERE actor_label = 'bootstrap' AND target_id = $1`, a.ID.String()).Scan(&n); err != nil || n != 1 {
		t.Fatalf("audit rows = %d, %v", n, err)
	}
}
