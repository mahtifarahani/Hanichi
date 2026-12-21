package admin

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/config"
	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/jobs"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/mcp"
	"github.com/mahtifarahani/hanichi/backend/internal/realtime"
)

const testBaseURL = "https://admin.example.test"

func randomEmail() string {
	return "a" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
}

func TestAdminPermissions(t *testing.T) {
	if len(PermissionsForRole("user")) != 0 || HasPerm("user", PermOverviewRead) || HasPerm("", PermOverviewRead) {
		t.Fatal("learners must have no admin permissions")
	}
	for _, perm := range []Perm{PermOverviewRead, PermAuditRead, PermContentModerate, PermGroupsModerate, PermUsersRead} {
		if !HasPerm("moderator", perm) {
			t.Errorf("moderator lacks %s", perm)
		}
	}
	for _, perm := range []Perm{PermUsersSuspend, PermSystemRead, PermJobsRead, PermProjectsManage, PermUsersRoles} {
		if HasPerm("moderator", perm) {
			t.Errorf("moderator has %s", perm)
		}
	}
	if !HasPerm("admin", PermJobsManage) || HasPerm("admin", PermUsersRoles) || HasPerm("admin", PermUsersDelete) {
		t.Error("admin permissions")
	}
	if !HasPerm("super_admin", PermUsersRoles) || !HasPerm("super_admin", PermUsersDelete) {
		t.Error("super admin permissions")
	}
	all := PermissionsForRole("super_admin")
	for _, perm := range all {
		if !perm.Valid() {
			t.Errorf("unknown permission %q", perm)
		}
	}
	if len(all) != 17 {
		t.Errorf("super admin has %d permissions, want all 17", len(all))
	}
	cases := []struct {
		actor, target string
		want          bool
	}{
		{"super_admin", "super_admin", true}, {"admin", "moderator", true}, {"admin", "admin", false},
		{"admin", "super_admin", false}, {"moderator", "user", true}, {"moderator", "moderator", false},
		{"user", "user", false},
	}
	for _, c := range cases {
		if CanActOn(c.actor, c.target) != c.want {
			t.Errorf("CanActOn(%s, %s) != %v", c.actor, c.target, c.want)
		}
	}
}

// TestAdminSecretReflection walks every Admin* schema in api.gen.go (and the structs they embed or
// reference) and fails on a JSON field whose name suggests a secret. Only the one-time secret of a
// newly created admin MCP token may be returned. A field holding a nested object is exempt from the
// token$ rule because the object's own fields are checked too.
func TestAdminSecretReflection(t *testing.T) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, "../../api/api.gen.go", nil, 0)
	if err != nil {
		t.Fatal(err)
	}
	structs := map[string]*ast.StructType{}
	for _, decl := range file.Decls {
		gen, ok := decl.(*ast.GenDecl)
		if !ok {
			continue
		}
		for _, spec := range gen.Specs {
			if ts, ok := spec.(*ast.TypeSpec); ok {
				if st, ok := ts.Type.(*ast.StructType); ok {
					structs[ts.Name.Name] = st
				}
			}
		}
	}
	forbidden := regexp.MustCompile(`(?i)password|hash|cipher|secret|token$|apikey`)
	allowed := map[string]bool{"AdminPanelMcpTokenCreated.secret": true}
	checked := map[string]bool{}
	var walk func(name string)
	walk = func(name string) {
		st := structs[name]
		if st == nil || checked[name] {
			return
		}
		checked[name] = true
		for _, field := range st.Fields.List {
			typeName := baseIdent(field.Type)
			if field.Tag != nil {
				tag := reflect.StructTag(strings.Trim(field.Tag.Value, "`")).Get("json")
				jsonName, _, _ := strings.Cut(tag, ",")
				nested := structs[typeName] != nil
				if jsonName != "" && forbidden.MatchString(jsonName) && !allowed[name+"."+jsonName] &&
					(!nested || !regexp.MustCompile(`(?i)^token$`).MatchString(jsonName)) {
					t.Errorf("%s.%s looks like a secret", name, jsonName)
				}
			}
			walk(typeName)
		}
	}
	count := 0
	for name := range structs {
		if strings.HasPrefix(name, "Admin") && !strings.HasSuffix(name, "Params") && !strings.HasSuffix(name, "RequestObject") &&
			!strings.Contains(name, "Response") {
			count++
			walk(name)
		}
	}
	if count < 40 || !checked["AdminUserDetail"] || !checked["AdminAiSetting"] || !checked["AdminPanelMcpToken"] {
		t.Fatalf("walked %d admin schemas: %v", count, checked)
	}
}

func baseIdent(expr ast.Expr) string {
	switch e := expr.(type) {
	case *ast.Ident:
		return e.Name
	case *ast.StarExpr:
		return baseIdent(e.X)
	case *ast.ArrayType:
		return baseIdent(e.Elt)
	case *ast.MapType:
		return baseIdent(e.Value)
	default:
		return ""
	}
}

type testEnv struct {
	t    *testing.T
	ctx  context.Context
	pool *pgxpool.Pool
	q    *sqlc.Queries
	svc  *Service
	h    http.Handler
}

func newTestEnv(t *testing.T) *testEnv {
	pool := dbtest.New(t)
	log := slog.New(slog.DiscardHandler)
	inserter, err := jobs.NewInserter(pool, log)
	if err != nil {
		t.Fatal(err)
	}
	cfg := config.Config{PublicBaseURL: testBaseURL, UploadDir: t.TempDir(), SessionTTL: time.Hour}
	svc := NewService(pool, inserter, realtime.NewHub(log), cfg, log)
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	t.Cleanup(cancel)
	return &testEnv{t: t, ctx: ctx, pool: pool, q: sqlc.New(pool), svc: svc, h: MCPHandler(svc, testBaseURL, log)}
}

// user creates an account with role and returns it as an actor.
func (e *testEnv) user(role string) Actor {
	e.t.Helper()
	email := randomEmail()
	id := dbtest.User(e.t, e.q, email)
	if _, err := e.pool.Exec(e.ctx, `UPDATE users SET role = $1 WHERE id = $2`, role, id); err != nil {
		e.t.Fatal(err)
	}
	return Actor{ID: id, Email: email, Role: role, Label: email}
}

func (e *testEnv) token(a Actor, name string, scopes ...api.AdminMcpScope) string {
	e.t.Helper()
	created, err := e.svc.CreatePanelToken(e.ctx, a, api.AdminPanelMcpTokenCreate{Name: name, Scopes: scopes})
	if err != nil {
		e.t.Fatal(err)
	}
	if !strings.HasPrefix(created.Secret, "hca_") || created.Token.Prefix != created.Secret[:8] || created.McpUrl != testBaseURL+"/mcp/admin" {
		e.t.Fatalf("created token = %+v", created.Token)
	}
	return created.Secret
}

type rpcResult struct {
	status int
	Result struct {
		Tools             []adminTool       `json:"tools"`
		Resources         []map[string]any  `json:"resources"`
		Contents          []map[string]any  `json:"contents"`
		IsError           bool              `json:"isError"`
		Content           []map[string]any  `json:"content"`
		StructuredContent json.RawMessage   `json:"structuredContent"`
		ProtocolVersion   string            `json:"protocolVersion"`
		ServerInfo        map[string]string `json:"serverInfo"`
	} `json:"result"`
	Error *rpcError `json:"error"`
}

func (e *testEnv) rpc(secret, method string, params any, headers ...string) rpcResult {
	e.t.Helper()
	msg := map[string]any{"jsonrpc": "2.0", "id": 1, "method": method}
	if params != nil {
		msg["params"] = params
	}
	body, _ := json.Marshal(msg)
	req := httptest.NewRequest(http.MethodPost, "/mcp/admin", strings.NewReader(string(body)))
	req.Header.Set("Content-Type", "application/json")
	if secret != "" {
		req.Header.Set("Authorization", "Bearer "+secret)
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	rec := httptest.NewRecorder()
	e.h.ServeHTTP(rec, req)
	out := rpcResult{status: rec.Code}
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
			e.t.Fatalf("%s: %v %s", method, err, rec.Body)
		}
	}
	return out
}

func (e *testEnv) call(secret, tool string, args any) rpcResult {
	e.t.Helper()
	return e.rpc(secret, "tools/call", map[string]any{"name": tool, "arguments": args})
}

func toolNames(r rpcResult) []string {
	names := []string{}
	for _, t := range r.Result.Tools {
		names = append(names, t.Name)
	}
	return names
}

func (e *testEnv) auditCount(action string, actor uuid.UUID) int {
	e.t.Helper()
	var n int
	if err := e.pool.QueryRow(e.ctx, `SELECT count(*) FROM admin_audit_logs WHERE action = $1 AND actor_id = $2`, action, actor).Scan(&n); err != nil {
		e.t.Fatal(err)
	}
	return n
}

func TestAdminLastSuperAdminGuard(t *testing.T) {
	e := newTestEnv(t)
	only := e.user("super_admin")
	// A super admin demoted while their request is in flight is the only way left to remove the
	// last one (self-actions are refused); the database trigger must stop it.
	ghost := e.user("admin")
	ghost.Role = "super_admin"
	for name, run := range map[string]func() error{
		"demote":  func() error { _, err := e.svc.SetUserRole(e.ctx, ghost, only.ID, api.AdminRoleAdmin); return err },
		"suspend": func() error { _, err := e.svc.SuspendUser(e.ctx, ghost, only.ID, api.AdminSuspendRequest{Reason: "x"}); return err },
		"delete":  func() error { return e.svc.DeleteUser(e.ctx, ghost, only.ID, strings.ToUpper(only.Email)) },
	} {
		err := run()
		var apiErr *Error
		if !errors.As(err, &apiErr) || apiErr.Status != http.StatusConflict || apiErr.Code != "last_super_admin" {
			t.Fatalf("%s the last super admin: %v", name, err)
		}
	}
	// The failed mutations' audit rows were rolled back with them.
	if n := e.auditCount(actionUserRoleChange, ghost.ID) + e.auditCount(actionUserSuspend, ghost.ID) + e.auditCount(actionUserDelete, ghost.ID); n != 0 {
		t.Fatalf("audit rows of rolled-back changes = %d", n)
	}
	u, err := e.q.AdminGetUser(e.ctx, only.ID)
	if err != nil || u.Role != "super_admin" || u.SuspendedAt != nil {
		t.Fatalf("last super admin changed: %+v %v", u, err)
	}

	// With a second super admin the demotion succeeds and is audited.
	second := e.user("super_admin")
	if _, err := e.svc.SetUserRole(e.ctx, second, only.ID, api.AdminRoleAdmin); err != nil {
		t.Fatal(err)
	}
	if e.auditCount(actionUserRoleChange, second.ID) != 1 {
		t.Fatal("role change not audited")
	}
	if _, err := e.svc.SetUserRole(e.ctx, second, second.ID, api.AdminRoleAdmin); !errors.Is(err, errSelfAction) {
		t.Fatalf("self demotion = %v", err)
	}
}

func TestAdminMCPServer(t *testing.T) {
	e := newTestEnv(t)
	admin := e.user("admin")
	moderator := e.user("moderator")
	learner := e.user("user")
	opsToken := e.token(admin, "ops-bot", api.AdminMcpScopeRead, api.AdminMcpScopeOps)
	modToken := e.token(moderator, "mod-bot", api.AdminMcpScopeRead, api.AdminMcpScopeModerate, api.AdminMcpScopeOps, api.AdminMcpScopeWrite)
	fullToken := e.token(admin, "full", api.AdminMcpScopeRead, api.AdminMcpScopeModerate, api.AdminMcpScopeOps, api.AdminMcpScopeWrite)

	// Learner (hcp_) tokens, unknown tokens and missing credentials are all rejected.
	learnerSvc := mcp.NewService(e.pool, nil, nil, testBaseURL)
	learnerToken, err := learnerSvc.CreateToken(e.ctx, learner.ID, api.McpTokenCreate{Name: "claude", Scopes: []api.McpScope{api.McpScopeRead}})
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{"", learnerToken.Secret, "hca_" + strings.Repeat("x", 43), opsToken + "x"} {
		if r := e.rpc(secret, "ping", nil); r.status != http.StatusUnauthorized {
			t.Fatalf("ping with %q = %d", secret[:min(len(secret), 4)], r.status)
		}
	}
	if r := e.rpc(opsToken, "ping", nil, "Origin", "https://evil.example"); r.status != http.StatusForbidden {
		t.Fatalf("foreign origin = %d", r.status)
	}
	if r := e.rpc(opsToken, "ping", nil, "Origin", testBaseURL); r.status != http.StatusOK {
		t.Fatalf("own origin = %d", r.status)
	}

	init := e.rpc(opsToken, "initialize", map[string]any{"protocolVersion": "2025-03-26"})
	if init.Result.ProtocolVersion != "2025-03-26" || init.Result.ServerInfo["name"] != "hanichi-admin" {
		t.Fatalf("initialize = %+v", init.Result)
	}
	if r := e.rpc(opsToken, "initialize", map[string]any{"protocolVersion": "1999-01-01"}); r.Result.ProtocolVersion != mcpProtocolVersion {
		t.Fatalf("fallback protocol = %q", r.Result.ProtocolVersion)
	}
	if r := e.rpc(opsToken, "nope", nil); r.Error == nil || r.Error.Code != -32601 {
		t.Fatalf("unknown method = %+v", r.Error)
	}

	// tools/list is the intersection of the token's scopes and the owner's live role.
	if len(adminTools(e.svc)) != 24 {
		t.Fatalf("tool count = %d", len(adminTools(e.svc)))
	}
	opsTools := toolNames(e.rpc(opsToken, "tools/list", nil))
	for _, want := range []string{"admin_get_overview", "admin_get_system_health", "admin_list_users", "admin_retry_job", "admin_pause_queue", "admin_retry_source"} {
		if !slices.Contains(opsTools, want) {
			t.Errorf("ops token misses %s", want)
		}
	}
	for _, hidden := range []string{"admin_suspend_user", "admin_delete_comment", "admin_send_announcement"} {
		if slices.Contains(opsTools, hidden) {
			t.Errorf("ops token lists %s without its scope", hidden)
		}
	}
	modTools := toolNames(e.rpc(modToken, "tools/list", nil))
	for _, want := range []string{"admin_list_users", "admin_delete_comment", "admin_list_groups", "admin_list_audit_logs"} {
		if !slices.Contains(modTools, want) {
			t.Errorf("moderator token misses %s", want)
		}
	}
	for _, hidden := range []string{"admin_suspend_user", "admin_get_system_health", "admin_list_jobs", "admin_retry_job", "admin_send_announcement"} {
		if slices.Contains(modTools, hidden) {
			t.Errorf("moderator lists %s beyond its role", hidden)
		}
	}
	// tools/call enforces both again.
	if r := e.call(modToken, "admin_get_system_health", nil); !r.Result.IsError {
		t.Fatal("moderator read system health")
	}
	if r := e.call(opsToken, "admin_suspend_user", map[string]any{"userId": learner.ID, "reason": "spam"}); !r.Result.IsError {
		t.Fatal("ops token suspended a user")
	}
	if r := e.call(opsToken, "admin_list_users", map[string]any{"bogus": 1}); !r.Result.IsError {
		t.Fatal("unknown argument accepted")
	}
	if r := e.rpc(opsToken, "tools/call", map[string]any{"name": "admin_nope"}); r.Error == nil || r.Error.Code != -32602 {
		t.Fatalf("unknown tool = %+v", r.Error)
	}

	users := e.call(opsToken, "admin_list_users", map[string]any{"q": learner.Email, "pageSize": 5})
	var page api.AdminUserPage
	if users.Result.IsError || json.Unmarshal(users.Result.StructuredContent, &page) != nil || page.Total != 1 || page.Items[0].Id != learner.ID {
		t.Fatalf("list users = %+v", users.Result)
	}
	if strings.Contains(string(users.Result.StructuredContent), "password") {
		t.Fatal("password leaked")
	}

	// Mutations are audited as "<email> (mcp:<token name>)".
	if r := e.call(fullToken, "admin_suspend_user", map[string]any{"userId": learner.ID, "reason": "spam", "revokeMcpTokens": true}); r.Result.IsError {
		t.Fatalf("suspend = %+v", r.Result.Content)
	}
	var label, ip string
	if err := e.pool.QueryRow(e.ctx, `SELECT actor_label, COALESCE(host(ip), '') FROM admin_audit_logs WHERE action = 'user.suspend' AND actor_id = $1`, admin.ID).Scan(&label, &ip); err != nil {
		t.Fatal(err)
	}
	if label != fmt.Sprintf("%s (mcp:%s)", admin.Email, "full") || ip == "" {
		t.Fatalf("audit actor = %q ip %q", label, ip)
	}
	if r := e.call(fullToken, "admin_suspend_user", map[string]any{"userId": admin.ID, "reason": "x"}); !r.Result.IsError ||
		!strings.Contains(r.Result.Content[0]["text"].(string), "خودتان") {
		t.Fatalf("self suspension = %+v", r.Result)
	}
	if r := e.call(fullToken, "admin_unsuspend_user", map[string]any{"userId": learner.ID}); r.Result.IsError {
		t.Fatalf("unsuspend = %+v", r.Result.Content)
	}
	ann := e.call(fullToken, "admin_send_announcement", map[string]any{"title": "سلام", "body": "به‌روزرسانی", "audience": "role", "targetRole": "moderator"})
	var item api.AdminAnnouncementItem
	if ann.Result.IsError || json.Unmarshal(ann.Result.StructuredContent, &item) != nil || item.RecipientCount != 1 ||
		item.CreatedByLabel != admin.Email+" (mcp:full)" {
		t.Fatalf("announcement = %+v", ann.Result)
	}
	if r := e.call(fullToken, "admin_pause_queue", map[string]any{"name": "missing"}); !r.Result.IsError {
		t.Fatal("paused an unknown queue")
	}

	// Resources follow the same rules.
	res := e.rpc(opsToken, "resources/list", nil)
	if len(res.Result.Resources) != 2 {
		t.Fatalf("admin resources = %+v", res.Result.Resources)
	}
	if r := e.rpc(opsToken, "resources/read", map[string]any{"uri": healthURI}); len(r.Result.Contents) != 1 ||
		strings.Contains(fmt.Sprint(r.Result.Contents[0]["text"]), "REGISTRATION_INVITE_CODE=") {
		t.Fatalf("health resource = %+v", r)
	}
	if r := e.rpc(modToken, "resources/read", map[string]any{"uri": healthURI}); r.Error == nil {
		t.Fatal("moderator read the health resource")
	}
	if r := e.rpc(modToken, "resources/read", map[string]any{"uri": overviewURI}); len(r.Result.Contents) != 1 {
		t.Fatalf("moderator overview = %+v", r)
	}

	// Live role and suspension: demoting or suspending the owner disables the token at once.
	if _, err := e.pool.Exec(e.ctx, `UPDATE users SET role = 'user' WHERE id = $1`, moderator.ID); err != nil {
		t.Fatal(err)
	}
	if r := e.rpc(modToken, "ping", nil); r.status != http.StatusUnauthorized {
		t.Fatalf("token of a demoted owner = %d", r.status)
	}
	super := e.user("super_admin")
	if _, err := e.svc.SuspendUser(e.ctx, super, admin.ID, api.AdminSuspendRequest{Reason: "rotate"}); err != nil {
		t.Fatal(err)
	}
	if r := e.rpc(opsToken, "ping", nil); r.status != http.StatusUnauthorized {
		t.Fatalf("token of a suspended owner = %d", r.status)
	}
	if _, err := e.svc.UnsuspendUser(e.ctx, super, admin.ID); err != nil {
		t.Fatal(err)
	}
	if r := e.rpc(opsToken, "ping", nil); r.status != http.StatusOK {
		t.Fatalf("token after unsuspend = %d", r.status)
	}

	// Token management: own tokens only, except for a super admin; revocation is immediate.
	list, err := e.svc.ListPanelTokens(e.ctx, admin)
	if err != nil || len(list.Items) != 2 {
		t.Fatalf("admin's tokens = %+v %v", list, err)
	}
	all, err := e.svc.ListPanelTokens(e.ctx, super)
	if err != nil || len(all.Items) < 3 {
		t.Fatalf("all tokens = %d %v", len(all.Items), err)
	}
	other := e.user("admin")
	if err := e.svc.RevokePanelToken(e.ctx, other, list.Items[0].Id); !errors.Is(err, errNotFound) {
		t.Fatalf("revoke someone else's token = %v", err)
	}
	for _, tok := range list.Items {
		if err := e.svc.RevokePanelToken(e.ctx, admin, tok.Id); err != nil {
			t.Fatal(err)
		}
	}
	if r := e.rpc(opsToken, "ping", nil); r.status != http.StatusUnauthorized {
		t.Fatalf("revoked token = %d", r.status)
	}
	if e.auditCount(actionAdminTokenRevoke, admin.ID) != 2 || e.auditCount(actionAdminTokenCreate, admin.ID) != 2 {
		t.Fatal("token create/revoke not audited")
	}
	if _, err := e.svc.CreatePanelToken(e.ctx, admin, api.AdminPanelMcpTokenCreate{Name: "dup", Scopes: []api.AdminMcpScope{"read", "read"}}); err == nil {
		t.Fatal("duplicate scopes accepted")
	}
	for i := range maxAdminTokens {
		e.token(other, fmt.Sprintf("t%d", i), api.AdminMcpScopeRead)
	}
	if _, err := e.svc.CreatePanelToken(e.ctx, other, api.AdminPanelMcpTokenCreate{Name: "one more", Scopes: []api.AdminMcpScope{"read"}}); !errors.Is(err, errAdminTokenLimit) {
		t.Fatalf("token limit = %v", err)
	}
}
