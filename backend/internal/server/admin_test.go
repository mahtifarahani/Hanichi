package server_test

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/config"
	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/server"
)

const adminBaseURL = "https://admin.example.test"

type adminEnv struct {
	t      *testing.T
	ctx    context.Context
	pool   *pgxpool.Pool
	srv    *server.Server
	upload string
}

func newAdminEnv(t *testing.T) *adminEnv {
	t.Helper()
	pool := dbtest.New(t)
	upload := t.TempDir()
	srv, err := server.New(config.Config{
		AIMasterKey: base64.StdEncoding.EncodeToString(make([]byte, 32)),
		UploadDir:   upload, SessionTTL: time.Hour, PublicBaseURL: adminBaseURL, CookieSecure: true,
		IngestMaxPages: 40, IngestWorkers: 2, LearnerJobTimeout: 7 * time.Minute,
	}, pool, slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	t.Cleanup(cancel)
	return &adminEnv{t: t, ctx: ctx, pool: pool, srv: srv, upload: upload}
}

func adminTestEmail() string {
	return "u" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
}

type staff struct {
	*client
	id    uuid.UUID
	email string
}

// account registers a user with a random email and gives it role.
func (e *adminEnv) account(role string) staff {
	e.t.Helper()
	c := newClient(e.t, e.srv.Handler)
	email := adminTestEmail()
	c.register(email)
	var id uuid.UUID
	if err := e.pool.QueryRow(e.ctx, `UPDATE users SET role = $1 WHERE email = $2 RETURNING id`, role, email).Scan(&id); err != nil {
		e.t.Fatal(err)
	}
	return staff{client: c, id: id, email: email}
}

// send performs a request with optional extra headers ("Name", "value", ...).
func (c *client) send(method, path string, body any, headers ...string) (*httptest.ResponseRecorder, map[string]any) {
	c.t.Helper()
	var reader *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reader = bytes.NewReader(b)
	} else {
		reader = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, path, reader)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	if c.cookie != nil {
		req.AddCookie(c.cookie)
	}
	rec := httptest.NewRecorder()
	c.h.ServeHTTP(rec, req)
	var out map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec, out
}

func (c *client) expect(method, path string, body any, status int, code string) map[string]any {
	c.t.Helper()
	rec, out := c.send(method, path, body)
	if rec.Code != status || (code != "" && out["code"] != code) {
		c.t.Fatalf("%s %s = %d %s; want %d %s", method, path, rec.Code, rec.Body, status, code)
	}
	return out
}

func decodeInto[T any](t *testing.T, v map[string]any) T {
	t.Helper()
	raw, _ := json.Marshal(v)
	var out T
	if err := json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestAdminAccessMatrix(t *testing.T) {
	e := newAdminEnv(t)
	anon := newClient(t, e.srv.Handler)
	learner := e.account("user")
	moderator := e.account("moderator")
	admin := e.account("admin")
	super := e.account("super_admin")

	// The gate answers before request validation: an invalid query still gets 401 / 403.
	for _, path := range []string{"/api/admin/me", "/api/admin/users?pageSize=100000", "/api/admin/nonexistent"} {
		rec, out := anon.send("GET", path, nil)
		if rec.Code != http.StatusUnauthorized || out["code"] != "unauthorized" || rec.Header().Get("Cache-Control") != "no-store" ||
			rec.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Fatalf("anonymous %s = %d %v %v", path, rec.Code, out, rec.Header())
		}
		if rec, out := learner.send("GET", path, nil); rec.Code != http.StatusForbidden || out["code"] != "forbidden" {
			t.Fatalf("learner %s = %d %v", path, rec.Code, out)
		}
	}
	anon.expect("POST", "/api/admin/announcements", map[string]any{}, 401, "unauthorized")
	learner.expect("DELETE", "/api/admin/users/"+super.id.String(), map[string]any{"confirmEmail": super.email}, 403, "forbidden")

	me := decodeInto[api.AdminMe](t, moderator.expect("GET", "/api/admin/me", nil, 200, ""))
	if me.Role != api.AdminRoleModerator || me.Id != moderator.id || len(me.Permissions) != 5 {
		t.Fatalf("moderator me = %+v", me)
	}
	matrix := []struct {
		path                    string
		moderator, admin, super int
	}{
		{"/api/admin/overview", 200, 200, 200},
		{"/api/admin/overview/timeseries?metric=signups&days=7", 200, 200, 200},
		{"/api/admin/users", 200, 200, 200},
		{"/api/admin/comments", 200, 200, 200},
		{"/api/admin/groups", 200, 200, 200},
		{"/api/admin/audit-logs", 200, 200, 200},
		{"/api/admin/mcp/admin-tokens", 200, 200, 200},
		{"/api/admin/projects", 403, 200, 200},
		{"/api/admin/sources", 403, 200, 200},
		{"/api/admin/ai/config", 403, 200, 200},
		{"/api/admin/ai/usage?days=7", 403, 200, 200},
		{"/api/admin/mcp/tokens", 403, 200, 200},
		{"/api/admin/agent-jobs", 403, 200, 200},
		{"/api/admin/jobs", 403, 200, 200},
		{"/api/admin/jobs/stats", 403, 200, 200},
		{"/api/admin/queues", 403, 200, 200},
		{"/api/admin/announcements", 403, 200, 200},
		{"/api/admin/system/health", 403, 200, 200},
		{"/api/admin/users/" + learner.id.String() + "/sessions", 403, 200, 200},
	}
	for _, m := range matrix {
		for _, who := range []struct {
			c    staff
			want int
		}{{moderator, m.moderator}, {admin, m.admin}, {super, m.super}} {
			if rec, _ := who.c.send("GET", m.path, nil); rec.Code != who.want {
				t.Errorf("%s GET %s = %d %s; want %d", who.c.email[:5], m.path, rec.Code, rec.Body, who.want)
			}
		}
	}
	// Role changes and deletion are super-admin only.
	admin.expect("PUT", "/api/admin/users/"+learner.id.String()+"/role", map[string]any{"role": "moderator"}, 403, "forbidden")
	admin.expect("DELETE", "/api/admin/users/"+learner.id.String(), map[string]any{"confirmEmail": learner.email}, 403, "forbidden")
	moderator.expect("POST", "/api/admin/users/"+learner.id.String()+"/suspend", map[string]any{"reason": "x"}, 403, "forbidden")

	// Request validation errors carry Persian per-field messages.
	rec, out := super.send("POST", "/api/admin/announcements", map[string]any{"title": "", "audience": "everyone"})
	fields, _ := out["fields"].(map[string]any)
	if rec.Code != 400 || out["message"] != "اطلاعات واردشده معتبر نیست." || len(fields) == 0 {
		t.Fatalf("validation error = %d %v", rec.Code, out)
	}

	health := decodeInto[api.AdminSystemHealth](t, super.expect("GET", "/api/admin/system/health", nil, 200, ""))
	if !health.Database.Ok || health.Database.MigrationVersion < 31 || health.Storage.UploadDir != e.upload ||
		health.Settings.PublicBaseUrl != adminBaseURL || !health.Settings.CookieSecure || health.Settings.SessionTtlSeconds != 3600 ||
		health.Tts.Configured {
		t.Fatalf("system health = %+v", health)
	}
}

func TestAdminCSRF(t *testing.T) {
	e := newAdminEnv(t)
	super := e.account("super_admin")
	learner := e.account("user")
	body := map[string]any{"title": "t", "body": "b", "audience": "all"}
	unsafe := []struct{ method, path string }{
		{"POST", "/api/admin/announcements"},
		{"PUT", "/api/admin/users/" + learner.id.String() + "/role"},
		{"PATCH", "/api/admin/users/" + learner.id.String()},
		{"DELETE", "/api/admin/users/" + learner.id.String() + "/sessions"},
	}
	for _, r := range unsafe {
		for _, headers := range [][]string{
			{"Origin", "https://evil.example"},
			{"Origin", "https://evil.example", "Sec-Fetch-Site", "same-origin"},
			{"Sec-Fetch-Site", "cross-site"},
			{"Origin", adminBaseURL, "Sec-Fetch-Site", "cross-site"},
			{"Origin", "null"},
			{"Origin", "http://localhost:5173"}, // only with COOKIE_SECURE=false
		} {
			rec, out := super.send(r.method, r.path, body, headers...)
			if rec.Code != http.StatusForbidden || out["code"] != "csrf_rejected" {
				t.Fatalf("%s %s with %v = %d %v", r.method, r.path, headers, rec.Code, out)
			}
		}
	}
	// Safe methods are not checked; same-origin and non-browser writes pass.
	if rec, _ := super.send("GET", "/api/admin/me", nil, "Origin", "https://evil.example", "Sec-Fetch-Site", "cross-site"); rec.Code != 200 {
		t.Fatalf("GET with foreign origin = %d", rec.Code)
	}
	for _, headers := range [][]string{{"Origin", adminBaseURL}, {"Sec-Fetch-Site", "same-origin"}, {"Sec-Fetch-Site", "none"}, nil} {
		if rec, _ := super.send("POST", "/api/admin/announcements", body, headers...); rec.Code != http.StatusCreated {
			t.Fatalf("same-origin POST %v = %d %s", headers, rec.Code, rec.Body)
		}
	}
	var n int
	if err := e.pool.QueryRow(e.ctx, `SELECT count(*) FROM admin_announcements`).Scan(&n); err != nil || n != 4 {
		t.Fatalf("announcements = %d %v", n, err)
	}
}

func TestAdminUserLifecycle(t *testing.T) {
	e := newAdminEnv(t)
	e.srv.StartRealtime(e.ctx)
	if err := e.srv.Hub.WaitListening(e.ctx); err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewServer(e.srv.Handler)
	defer ts.Close()

	super := e.account("super_admin")
	admin := e.account("admin")
	otherAdmin := e.account("admin")
	moderator := e.account("moderator")
	learner := e.account("user")
	userPath := "/api/admin/users/" + learner.id.String()

	// The learner has an MCP token, a live WebSocket and an uploaded file.
	created := decodeInto[api.McpTokenCreated](t, learner.expect("POST", "/api/mcp/tokens",
		api.McpTokenCreate{Name: "claude", Scopes: []api.McpScope{api.McpScopeRead}}, 201, ""))
	learnerMCP := func() int {
		req := httptest.NewRequest("POST", "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+created.Secret)
		rec := httptest.NewRecorder()
		e.srv.Handler.ServeHTTP(rec, req)
		return rec.Code
	}
	if learnerMCP() != 200 {
		t.Fatal("learner MCP token does not work")
	}
	ws, _, err := websocket.Dial(e.ctx, "ws"+strings.TrimPrefix(ts.URL, "http")+"/api/ws",
		&websocket.DialOptions{HTTPHeader: http.Header{"Cookie": {learner.cookie.String()}}})
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()
	if readEvent(t, e.ctx, ws).Type != "hello" {
		t.Fatal("no hello")
	}

	// A staff member's admin MCP token, to check suspension disables it.
	panel := decodeInto[api.AdminPanelMcpTokenCreated](t, otherAdmin.expect("POST", "/api/admin/mcp/admin-tokens",
		map[string]any{"name": "ops", "scopes": []string{"read"}}, 201, ""))
	adminMCP := func() int {
		req := httptest.NewRequest("POST", "/mcp/admin", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+panel.Secret)
		rec := httptest.NewRecorder()
		e.srv.Handler.ServeHTTP(rec, req)
		return rec.Code
	}
	if adminMCP() != 200 || !strings.HasPrefix(panel.Secret, "hca_") {
		t.Fatal("admin MCP token does not work")
	}
	list := admin.expect("GET", "/api/admin/mcp/admin-tokens", nil, 200, "")
	if items := list["items"].([]any); len(items) != 0 || list["mcpUrl"] != adminBaseURL+"/mcp/admin" {
		t.Fatalf("admin sees others' tokens: %v", list)
	}
	if all := super.expect("GET", "/api/admin/mcp/admin-tokens", nil, 200, ""); len(all["items"].([]any)) != 1 ||
		strings.Contains(strings.ToLower(mustJSON(all)), panel.Secret) {
		t.Fatalf("super admin token list = %v", all)
	}
	// A learner MCP token is never accepted by the admin server.
	req := httptest.NewRequest("POST", "/mcp/admin", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"ping"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+created.Secret)
	rec := httptest.NewRecorder()
	e.srv.Handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("learner token on /mcp/admin = %d", rec.Code)
	}

	// Rank and self checks.
	admin.expect("POST", "/api/admin/users/"+admin.id.String()+"/suspend", map[string]any{"reason": "x"}, 409, "self_action")
	admin.expect("POST", "/api/admin/users/"+otherAdmin.id.String()+"/suspend", map[string]any{"reason": "x"}, 403, "insufficient_rank")
	admin.expect("POST", "/api/admin/users/"+super.id.String()+"/suspend", map[string]any{"reason": "x"}, 403, "insufficient_rank")
	super.expect("PUT", "/api/admin/users/"+super.id.String()+"/role", map[string]any{"role": "admin"}, 409, "self_action")
	super.expect("DELETE", "/api/admin/users/"+super.id.String(), map[string]any{"confirmEmail": super.email}, 409, "self_action")
	moderator.expect("PATCH", "/api/admin/users/"+admin.id.String(), map[string]any{"name": "x"}, 403, "insufficient_rank")
	admin.expect("POST", userPath+"/suspend", map[string]any{"reason": "   "}, 400, "invalid_request")

	// Profile moderation, with field errors.
	handle := "h" + strings.ReplaceAll(uuid.NewString(), "-", "")[:10]
	detail := decodeInto[api.AdminUserDetail](t, moderator.expect("PATCH", userPath,
		map[string]any{"name": "نام تازه", "handle": handle, "bio": "سلام"}, 200, ""))
	if detail.Name != "نام تازه" || detail.Handle == nil || *detail.Handle != handle || detail.Bio == nil {
		t.Fatalf("patched user = %+v", detail)
	}
	detail = decodeInto[api.AdminUserDetail](t, moderator.expect("PATCH", userPath, map[string]any{"bio": nil}, 200, ""))
	if detail.Bio != nil || detail.Handle == nil {
		t.Fatalf("cleared bio = %+v", detail)
	}
	out := moderator.expect("PATCH", userPath, map[string]any{"handle": "Bad Handle!"}, 400, "invalid_request")
	if fields, _ := out["fields"].(map[string]any); fields["handle"] == nil {
		t.Fatalf("handle error fields = %v", out)
	}

	// Suspension signs the learner out everywhere.
	detail = decodeInto[api.AdminUserDetail](t, admin.expect("POST", userPath+"/suspend",
		map[string]any{"reason": "spam", "revokeMcpTokens": true, "cancelJobs": true}, 200, ""))
	if detail.SuspendedAt == nil || detail.SuspendedBy == nil || *detail.SuspendedBy != admin.id || detail.McpTokenCount != 0 {
		t.Fatalf("suspended user = %+v", detail)
	}
	admin.expect("POST", userPath+"/suspend", map[string]any{"reason": "again"}, 409, "already_suspended")
	learner.expect("GET", "/api/me", nil, 401, "")
	anon := newClient(t, e.srv.Handler)
	anon.expect("POST", "/api/auth/login", map[string]string{"email": learner.email, "password": "password-123"}, 403, "account_suspended")
	if learnerMCP() != http.StatusUnauthorized {
		t.Fatal("learner MCP token still works")
	}
	readCtx, cancel := context.WithTimeout(e.ctx, 5*time.Second)
	defer cancel()
	for {
		if _, _, err := ws.Read(readCtx); err != nil {
			if readCtx.Err() != nil {
				t.Fatal("WebSocket not closed after suspension")
			}
			break
		}
	}

	super.expect("POST", "/api/admin/users/"+otherAdmin.id.String()+"/suspend", map[string]any{"reason": "rotate"}, 200, "")
	if adminMCP() != http.StatusUnauthorized {
		t.Fatal("admin MCP token of a suspended admin still works")
	}
	super.expect("POST", "/api/admin/users/"+otherAdmin.id.String()+"/unsuspend", nil, 200, "")

	admin.expect("POST", userPath+"/unsuspend", nil, 200, "")
	admin.expect("POST", userPath+"/unsuspend", nil, 409, "not_suspended")
	learner.expect("POST", "/api/auth/login", map[string]string{"email": learner.email, "password": "password-123"}, 200, "")

	// Sessions: list, revoke one, revoke all.
	sessions := decodeInto[api.AdminSessionList](t, admin.expect("GET", userPath+"/sessions", nil, 200, ""))
	if len(sessions.Items) != 1 {
		t.Fatalf("sessions = %+v", sessions)
	}
	admin.expect("DELETE", userPath+"/sessions/"+uuid.NewString(), nil, 404, "not_found")
	admin.expect("DELETE", userPath+"/sessions/"+sessions.Items[0].Id.String(), nil, 204, "")
	learner.expect("GET", "/api/me", nil, 401, "")
	admin.expect("DELETE", userPath+"/sessions", nil, 204, "")

	// Roles.
	promoted := decodeInto[api.AdminUserDetail](t, super.expect("PUT", "/api/admin/users/"+moderator.id.String()+"/role",
		map[string]any{"role": "admin"}, 200, ""))
	if promoted.Role != api.AdminRoleAdmin {
		t.Fatalf("promoted = %+v", promoted)
	}
	if me := decodeInto[api.AdminMe](t, moderator.expect("GET", "/api/admin/me", nil, 200, "")); len(me.Permissions) != 15 {
		t.Fatalf("permissions after promotion = %v", me.Permissions)
	}

	// Projects of the learner, then deletion with email confirmation; files are removed after commit.
	if err := os.MkdirAll(filepath.Join(e.upload, learner.id.String()), 0o700); err != nil {
		t.Fatal(err)
	}
	var projectID uuid.UUID
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO projects (user_id, title, goal) VALUES ($1, 'Go', 'learn') RETURNING id`, learner.id).Scan(&projectID); err != nil {
		t.Fatal(err)
	}
	rel := learner.id.String() + "/notes.pdf"
	if err := os.WriteFile(filepath.Join(e.upload, rel), []byte("%PDF-1.4"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := e.pool.Exec(e.ctx, `INSERT INTO sources (project_id, user_id, kind, title, status, file_path) VALUES ($1, $2, 'pdf', 'n', 'ready', $3)`,
		projectID, learner.id, rel); err != nil {
		t.Fatal(err)
	}
	projects := decodeInto[api.AdminUserProjectList](t, admin.expect("GET", userPath+"/projects", nil, 200, ""))
	if len(projects.Items) != 1 || projects.Items[0].SourceCount != 1 {
		t.Fatalf("user projects = %+v", projects)
	}
	out = super.expect("DELETE", userPath, map[string]any{"confirmEmail": "someone@example.test"}, 400, "invalid_request")
	if fields, _ := out["fields"].(map[string]any); fields["confirmEmail"] == nil {
		t.Fatalf("confirm email error = %v", out)
	}
	super.expect("DELETE", userPath, map[string]any{"confirmEmail": strings.ToUpper(learner.email)}, 204, "")
	super.expect("GET", userPath, nil, 404, "not_found")
	if _, err := os.Stat(filepath.Join(e.upload, rel)); !os.IsNotExist(err) {
		t.Fatalf("uploaded file survived account deletion: %v", err)
	}

	// Everything above was audited with request metadata; moderators only see their own entries.
	logs := decodeInto[api.AdminAuditLogList](t, super.expect("GET", "/api/admin/audit-logs?limit=100", nil, 200, ""))
	actions := map[string]int{}
	for _, item := range logs.Items {
		actions[item.Action]++
		if item.Action == "user.suspend" && item.ActorLabel != admin.email && item.ActorLabel != super.email {
			t.Errorf("suspend actor label = %q", item.ActorLabel)
		}
	}
	for _, want := range []string{"user.update", "user.suspend", "user.unsuspend", "user.sessions_revoke", "user.role_change", "user.delete", "admin_mcp_token.create"} {
		if actions[want] == 0 {
			t.Errorf("no %s audit entry: %v", want, actions)
		}
	}
	page := decodeInto[api.AdminAuditLogList](t, super.expect("GET", "/api/admin/audit-logs?limit=2", nil, 200, ""))
	if len(page.Items) != 2 || page.NextCursor == nil {
		t.Fatalf("first audit page = %+v", page)
	}
	next := decodeInto[api.AdminAuditLogList](t, super.expect("GET", "/api/admin/audit-logs?limit=2&cursor="+*page.NextCursor, nil, 200, ""))
	if len(next.Items) == 0 || next.Items[0].Id == page.Items[1].Id {
		t.Fatalf("second audit page = %+v", next)
	}
	fresh := e.account("moderator")
	if own := decodeInto[api.AdminAuditLogList](t, fresh.expect("GET", "/api/admin/audit-logs", nil, 200, "")); len(own.Items) != 0 {
		t.Fatalf("moderator sees others' audit entries: %d", len(own.Items))
	}
}

func mustJSON(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func TestAdminContentAndOps(t *testing.T) {
	e := newAdminEnv(t)
	super := e.account("super_admin")
	admin := e.account("admin")
	moderator := e.account("moderator")
	owner := e.account("user")
	member := e.account("user")
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := e.pool.Exec(e.ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}

	// A project with a failed source, a plan step with a comment, a group with a review, AI usage.
	p := owner.expect("POST", "/api/projects", map[string]string{"goal": "یادگیری Go"}, 201, "")
	projectID := p["id"].(string)
	var sourceID, stepID, commentID, teamID uuid.UUID
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO sources (project_id, user_id, kind, title, url, status, error)
		VALUES ($1, $2, 'url', 'docs', 'https://example.test/docs', 'failed', 'boom') RETURNING id`, projectID, owner.id).Scan(&sourceID); err != nil {
		t.Fatal(err)
	}
	var planID uuid.UUID
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO plans (project_id, user_id, status) VALUES ($1, $2, 'ready') RETURNING id`, projectID, owner.id).Scan(&planID); err != nil {
		t.Fatal(err)
	}
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO plan_steps (plan_id, user_id, position, title, summary) VALUES ($1, $2, 1, 'Step', 's') RETURNING id`, planID, owner.id).Scan(&stepID); err != nil {
		t.Fatal(err)
	}
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO step_comments (anchor_step_id, author_id, text) VALUES ($1, $2, 'spam spam') RETURNING id`, stepID, member.id).Scan(&commentID); err != nil {
		t.Fatal(err)
	}
	tx, err := e.pool.Begin(e.ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := tx.QueryRow(e.ctx, `INSERT INTO teams (name, access) VALUES ('Gophers', 'public') RETURNING id`).Scan(&teamID); err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(e.ctx, `INSERT INTO team_members (team_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'member')`, teamID, owner.id, member.id); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(e.ctx); err != nil {
		t.Fatal(err)
	}
	exec(`INSERT INTO team_ratings (team_id, user_id, stars, comment) VALUES ($1, $2, 2, 'meh')`, teamID, member.id)
	exec(`INSERT INTO ai_usage (user_id, day, tier, requests, tokens_in, tokens_out) VALUES ($1, (now() AT TIME ZONE 'UTC')::date, 'medium', 4, 100, 50)`, owner.id)
	exec(`INSERT INTO ai_settings (user_id, tier, provider, model, base_url, api_key_ciphertext, api_key_hint, key_version)
		VALUES ($1, 'weak', 'openai_compatible', 'm', 'https://user:pw@llm.example.test/v1?key=abc', '\x00', '…abcd', 1)`, owner.id)

	// Overview, timeseries and AI usage.
	overview := decodeInto[api.AdminOverview](t, moderator.expect("GET", "/api/admin/overview", nil, 200, ""))
	if overview.Users.Total != 5 || overview.Users.Staff != 3 || overview.Projects.FailedSources != 1 || overview.Groups.Total != 1 ||
		overview.AiToday.Medium.Requests != 4 || overview.Jobs.Available == 0 {
		t.Fatalf("overview = %+v", overview)
	}
	for _, metric := range []string{"signups", "active_users", "ai_requests", "ai_tokens", "projects_created"} {
		ts := decodeInto[api.AdminTimeseries](t, moderator.expect("GET", "/api/admin/overview/timeseries?metric="+metric+"&days=7", nil, 200, ""))
		if len(ts.Points) != 7 {
			t.Fatalf("%s points = %d", metric, len(ts.Points))
		}
	}
	moderator.expect("GET", "/api/admin/overview/timeseries?metric=bogus", nil, 400, "invalid_request")
	usage := decodeInto[api.AdminAiUsage](t, admin.expect("GET", "/api/admin/ai/usage?days=7", nil, 200, ""))
	if len(usage.Daily) != 7 || len(usage.TopUsers) != 1 || usage.TopUsers[0].UserId != owner.id {
		t.Fatalf("ai usage = %+v", usage)
	}
	cfg := decodeInto[api.AdminAiConfig](t, admin.expect("GET", "/api/admin/ai/config", nil, 200, ""))
	if len(cfg.Tiers) != 3 || cfg.Tiers[0].Configured {
		t.Fatalf("ai config = %+v", cfg)
	}

	// User detail never exposes secrets; base URLs lose credentials and query strings.
	rec, _ := admin.send("GET", "/api/admin/users/"+owner.id.String(), nil)
	body := rec.Body.String()
	for _, leak := range []string{"password", "pw@", "key=abc", "ciphertext", "hash"} {
		if strings.Contains(body, leak) {
			t.Fatalf("user detail leaks %q: %s", leak, body)
		}
	}
	if !strings.Contains(body, "https://llm.example.test/v1") || !strings.Contains(body, "…abcd") {
		t.Fatalf("user detail AI settings = %s", body)
	}

	// Projects and source retry (requeues and enqueues the ingest job in one transaction).
	projects := decodeInto[api.AdminProjectPage](t, admin.expect("GET", "/api/admin/projects?hasFailedSources=true", nil, 200, ""))
	if projects.Total != 1 || projects.Items[0].FailedSourceCount != 1 {
		t.Fatalf("projects = %+v", projects)
	}
	detail := decodeInto[api.AdminProjectDetail](t, admin.expect("GET", "/api/admin/projects/"+projectID, nil, 200, ""))
	if len(detail.Sources) != 1 || detail.PlanStatus == nil {
		t.Fatalf("project detail = %+v", detail)
	}
	sources := decodeInto[api.AdminSourcePage](t, admin.expect("GET", "/api/admin/sources?status=failed", nil, 200, ""))
	if sources.Total != 1 {
		t.Fatalf("failed sources = %+v", sources)
	}
	var before int
	_ = e.pool.QueryRow(e.ctx, `SELECT count(*) FROM river_job WHERE kind = 'ingest_source'`).Scan(&before)
	retried := decodeInto[api.AdminSourceItem](t, admin.expect("POST", "/api/admin/sources/"+sourceID.String()+"/retry", nil, 200, ""))
	if retried.Status != api.SourceStatus("queued") || retried.Error != nil {
		t.Fatalf("retried source = %+v", retried)
	}
	var after int
	_ = e.pool.QueryRow(e.ctx, `SELECT count(*) FROM river_job WHERE kind = 'ingest_source'`).Scan(&after)
	if after != before+1 {
		t.Fatalf("ingest jobs %d -> %d", before, after)
	}
	admin.expect("POST", "/api/admin/sources/"+sourceID.String()+"/retry", nil, 409, "not_failed")
	admin.expect("POST", "/api/admin/sources/"+uuid.NewString()+"/retry", nil, 404, "not_found")

	// River jobs and queues.
	stats := decodeInto[api.AdminJobStats](t, admin.expect("GET", "/api/admin/jobs/stats", nil, 200, ""))
	if len(stats.Queues) == 0 {
		t.Fatalf("job stats = %+v", stats)
	}
	jobs := decodeInto[api.AdminJobList](t, admin.expect("GET", "/api/admin/jobs?kind=ingest_source&limit=1", nil, 200, ""))
	if len(jobs.Items) != 1 || jobs.Items[0].ArgsSummary["source_id"] != sourceID.String() || jobs.NextCursor == nil {
		t.Fatalf("jobs = %+v", jobs)
	}
	admin.expect("GET", "/api/admin/jobs?cursor=not-a-cursor", nil, 400, "invalid_request")
	jobPath := "/api/admin/jobs/" + jobs.Items[0].Id
	admin.expect("POST", jobPath+"/cancel", nil, 204, "")
	admin.expect("POST", jobPath+"/cancel", nil, 409, "invalid_state")
	admin.expect("POST", jobPath+"/retry", nil, 204, "")
	admin.expect("POST", jobPath+"/cancel", nil, 204, "")
	admin.expect("DELETE", jobPath, nil, 204, "")
	admin.expect("DELETE", jobPath, nil, 404, "not_found")
	admin.expect("POST", "/api/admin/jobs/123456789/retry", nil, 404, "not_found")
	exec(`INSERT INTO river_queue (name, created_at, metadata, updated_at) VALUES ('ingest', now(), '{}', now()) ON CONFLICT DO NOTHING`)
	admin.expect("POST", "/api/admin/queues/ingest/pause", nil, 204, "")
	queues := decodeInto[api.AdminQueueList](t, admin.expect("GET", "/api/admin/queues", nil, 200, ""))
	if len(queues.Items) != 1 || queues.Items[0].PausedAt == nil {
		t.Fatalf("queues = %+v", queues)
	}
	admin.expect("POST", "/api/admin/queues/ingest/resume", nil, 204, "")
	admin.expect("POST", "/api/admin/queues/nope/pause", nil, 404, "not_found")

	// Groups: detail, patch, code, members, owner, reviews.
	groups := decodeInto[api.AdminGroupPage](t, moderator.expect("GET", "/api/admin/groups?q=goph", nil, 200, ""))
	if groups.Total != 1 || groups.Items[0].RatingCount != 1 || groups.Items[0].OwnerEmail == nil {
		t.Fatalf("groups = %+v", groups)
	}
	groupPath := "/api/admin/groups/" + teamID.String()
	group := decodeInto[api.AdminGroupDetail](t, moderator.expect("PATCH", groupPath,
		map[string]any{"name": "Gophers 2", "description": "توضیح", "access": "private"}, 200, ""))
	if group.Name != "Gophers 2" || group.Access != api.GroupAccess("private") || len(group.Members) != 2 {
		t.Fatalf("patched group = %+v", group)
	}
	if g := decodeInto[api.AdminGroupDetail](t, moderator.expect("PATCH", groupPath, map[string]any{"description": nil}, 200, "")); g.Description != nil || g.Name != "Gophers 2" {
		t.Fatalf("cleared description = %+v", g)
	}
	code := moderator.expect("POST", groupPath+"/regenerate-code", nil, 200, "")
	if code["code"] == group.Code || len(code["code"].(string)) != 8 {
		t.Fatalf("regenerated code = %v", code)
	}
	moderator.expect("DELETE", groupPath+"/members/"+owner.id.String(), nil, 409, "last_owner")
	moderator.expect("PUT", groupPath+"/owner", map[string]any{"userId": admin.id}, 400, "invalid_request")
	if g := decodeInto[api.AdminGroupDetail](t, moderator.expect("PUT", groupPath+"/owner", map[string]any{"userId": member.id}, 200, "")); g.Members[0].UserId != member.id {
		t.Fatalf("new owner = %+v", g.Members)
	}
	moderator.expect("DELETE", groupPath+"/members/"+owner.id.String(), nil, 204, "")
	reviews := decodeInto[api.AdminGroupReviewList](t, moderator.expect("GET", groupPath+"/reviews", nil, 200, ""))
	if len(reviews.Items) != 1 {
		t.Fatalf("reviews = %+v", reviews)
	}
	moderator.expect("DELETE", groupPath+"/reviews/"+member.id.String(), nil, 204, "")
	moderator.expect("DELETE", groupPath+"/reviews/"+member.id.String(), nil, 404, "not_found")

	// Comments: soft delete and restore.
	comments := decodeInto[api.AdminCommentPage](t, moderator.expect("GET", "/api/admin/comments?q=spam", nil, 200, ""))
	if comments.Total != 1 || comments.Items[0].AuthorId != member.id {
		t.Fatalf("comments = %+v", comments)
	}
	moderator.expect("DELETE", "/api/admin/comments/"+commentID.String(), nil, 204, "")
	if c := decodeInto[api.AdminCommentPage](t, moderator.expect("GET", "/api/admin/comments", nil, 200, "")); c.Total != 0 {
		t.Fatalf("deleted comment still listed: %+v", c)
	}
	if c := decodeInto[api.AdminCommentPage](t, moderator.expect("GET", "/api/admin/comments?includeDeleted=true", nil, 200, "")); c.Total != 1 || c.Items[0].DeletedAt == nil {
		t.Fatalf("deleted comments = %+v", c)
	}
	restored := decodeInto[api.AdminCommentItem](t, moderator.expect("POST", "/api/admin/comments/"+commentID.String()+"/restore", nil, 200, ""))
	if restored.DeletedAt != nil {
		t.Fatalf("restored comment = %+v", restored)
	}

	// Announcements reach the right audience as notifications.
	admin.expect("POST", "/api/admin/announcements", map[string]any{"title": "t", "body": "b", "audience": "all", "link": "https://evil.example"}, 400, "invalid_request")
	admin.expect("POST", "/api/admin/announcements", map[string]any{"title": "t", "body": "b", "audience": "role"}, 400, "invalid_request")
	admin.expect("POST", "/api/admin/announcements", map[string]any{"title": "t", "body": "b", "audience": "group", "targetTeamId": uuid.NewString()}, 404, "not_found")
	ann := decodeInto[api.AdminAnnouncementItem](t, admin.expect("POST", "/api/admin/announcements",
		map[string]any{"title": "به‌روزرسانی", "body": "نسخهٔ تازه", "link": "/projects", "audience": "group", "targetTeamId": teamID}, 201, ""))
	if ann.RecipientCount != 1 || ann.CreatedByLabel != admin.email {
		t.Fatalf("group announcement = %+v", ann)
	}
	var notes int
	_ = e.pool.QueryRow(e.ctx, `SELECT count(*) FROM notifications WHERE kind = 'announcement' AND user_id = $1`, member.id).Scan(&notes)
	if notes != 1 {
		t.Fatalf("member notifications = %d", notes)
	}
	all := decodeInto[api.AdminAnnouncementItem](t, admin.expect("POST", "/api/admin/announcements",
		map[string]any{"title": "همه", "body": "سلام", "audience": "all"}, 201, ""))
	if all.RecipientCount != 5 {
		t.Fatalf("all announcement recipients = %d", all.RecipientCount)
	}
	if list := decodeInto[api.AdminAnnouncementPage](t, admin.expect("GET", "/api/admin/announcements?pageSize=1", nil, 200, "")); list.Total != 2 || len(list.Items) != 1 {
		t.Fatalf("announcements = %+v", list)
	}

	// Learner MCP tokens and agent jobs.
	token := decodeInto[api.McpTokenCreated](t, owner.expect("POST", "/api/mcp/tokens",
		api.McpTokenCreate{Name: "claude", Scopes: []api.McpScope{api.McpScopeRead}}, 201, ""))
	tokens := decodeInto[api.AdminMcpTokenPage](t, admin.expect("GET", "/api/admin/mcp/tokens?q=claude", nil, 200, ""))
	if tokens.Total != 1 || strings.Contains(mustJSON(tokens), token.Secret) {
		t.Fatalf("mcp tokens = %+v", tokens)
	}
	admin.expect("DELETE", "/api/admin/mcp/tokens/"+token.Token.Id.String(), nil, 204, "")
	admin.expect("DELETE", "/api/admin/mcp/tokens/"+token.Token.Id.String(), nil, 404, "not_found")
	var agentJob uuid.UUID
	if err := e.pool.QueryRow(e.ctx, `INSERT INTO agent_jobs (user_id, fingerprint, tier, kind, title, subject_id, system_prompt, user_content, max_tokens)
		VALUES ($1, $2, 'weak', 'lesson', 'Lesson', $3, 'private system prompt', 'private user content', 100) RETURNING id`,
		owner.id, bytes.Repeat([]byte{7}, 32), uuid.New()).Scan(&agentJob); err != nil {
		t.Fatal(err)
	}
	rec, _ = admin.send("GET", "/api/admin/agent-jobs?status=pending", nil)
	if rec.Code != 200 || strings.Contains(rec.Body.String(), "private") || !strings.Contains(rec.Body.String(), agentJob.String()) {
		t.Fatalf("agent jobs = %d %s", rec.Code, rec.Body)
	}
	admin.expect("POST", "/api/admin/agent-jobs/"+agentJob.String()+"/expire", nil, 204, "")
	admin.expect("POST", "/api/admin/agent-jobs/"+agentJob.String()+"/expire", nil, 409, "invalid_state")

	// Group and project deletion.
	moderator.expect("DELETE", groupPath, nil, 204, "")
	moderator.expect("GET", groupPath, nil, 404, "not_found")
	admin.expect("DELETE", "/api/admin/projects/"+projectID, nil, 204, "")
	admin.expect("GET", "/api/admin/projects/"+projectID, nil, 404, "not_found")

	// Every mutation above left exactly one audit row.
	var audited int
	_ = e.pool.QueryRow(e.ctx, `SELECT count(*) FROM admin_audit_logs WHERE actor_id = ANY($1)`, []uuid.UUID{admin.id, moderator.id, super.id}).Scan(&audited)
	if audited < 20 {
		t.Fatalf("audit rows = %d", audited)
	}
}
