package admin

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"slices"
	"strings"

	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

// The admin panel MCP server speaks the same stateless Streamable HTTP dialect as the learner
// server (/mcp): one JSON-RPC request per POST, one JSON response.
const mcpProtocolVersion = "2025-06-18"

var mcpProtocolVersions = []string{"2025-11-25", mcpProtocolVersion, "2025-03-26", "2024-11-05"}

const (
	overviewURI = "hanichi-admin://overview"
	healthURI   = "hanichi-admin://health"
)

const mcpInstructions = "You are connected to the Hanichi (هنی‌چی) admin panel as a staff member. " +
	"Every tool acts with the token owner's live role and the token's scopes; actions you cannot perform are not listed. " +
	"Mutating tools (suspend, unsuspend, revoke sessions, delete/restore comments, retry sources and jobs, cancel jobs, pause/resume queues, send announcements) " +
	"are recorded in the audit log under your name. Confirm destructive actions with the human before calling them, and never ask for or reveal passwords, keys or tokens."

type mcpHandler struct {
	svc    *Service
	log    *slog.Logger
	origin string
	tools  []adminTool
}

// MCPHandler serves POST /mcp/admin, authenticated only by admin panel tokens (Bearer hca_...).
func MCPHandler(svc *Service, publicBaseURL string, log *slog.Logger) http.Handler {
	var origin string
	if u, err := url.Parse(publicBaseURL); err == nil && u.Host != "" {
		origin = u.Scheme + "://" + u.Host
	}
	return &mcpHandler{svc: svc, log: log, origin: origin, tools: adminTools(svc)}
}

type rpcRequest struct {
	Version string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	Version string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

func (h *mcpHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if origin := r.Header.Get("Origin"); origin != "" && !strings.EqualFold(origin, h.origin) {
		http.Error(w, "Forbidden origin", http.StatusForbidden)
		return
	}
	scheme, secret, found := strings.Cut(r.Header.Get("Authorization"), " ")
	if !found || !strings.EqualFold(scheme, "Bearer") {
		secret = ""
	}
	token, err := h.svc.authenticateToken(r.Context(), strings.TrimSpace(secret))
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		w.Header().Set("WWW-Authenticate", `Bearer realm="hanichi-admin"`)
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	case errors.Is(err, errAdminRateLimit):
		w.Header().Set("Retry-After", "60")
		http.Error(w, "Too many requests", http.StatusTooManyRequests)
		return
	case err != nil:
		h.log.ErrorContext(r.Context(), "admin MCP auth", "err", err)
		http.Error(w, "Internal error", http.StatusInternalServerError)
		return
	}
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if v := r.Header.Get("MCP-Protocol-Version"); v != "" && !slices.Contains(mcpProtocolVersions, v) {
		http.Error(w, "Unsupported protocol version", http.StatusBadRequest)
		return
	}
	if media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || media != "application/json" {
		http.Error(w, "Content-Type must be application/json", http.StatusUnsupportedMediaType)
		return
	}
	if !acceptsJSON(r.Header.Get("Accept")) {
		http.Error(w, "Client must accept application/json", http.StatusNotAcceptable)
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "Request too large", http.StatusRequestEntityTooLarge)
			return
		}
		writeRPC(w, http.StatusBadRequest, nil, nil, &rpcError{-32700, "Parse error"})
		return
	}
	var req rpcRequest
	if !json.Valid(body) {
		writeRPC(w, http.StatusBadRequest, nil, nil, &rpcError{-32700, "Parse error"})
		return
	}
	if err := json.Unmarshal(body, &req); err != nil || req.Version != "2.0" || req.Method == "" {
		writeRPC(w, http.StatusBadRequest, nil, nil, &rpcError{-32600, "Invalid request"})
		return
	}
	if len(req.ID) == 0 { // notification
		w.WriteHeader(http.StatusAccepted)
		return
	}
	if !validRPCID(req.ID) {
		writeRPC(w, http.StatusBadRequest, nil, nil, &rpcError{-32600, "Invalid request ID"})
		return
	}
	actor := Actor{ID: token.UserID, Email: token.Email, Role: token.Role,
		Label:     fmt.Sprintf("%s (mcp:%s)", token.Email, token.Name),
		IP:        remoteIP(r.RemoteAddr),
		UserAgent: truncate(strings.ToValidUTF8(strings.TrimSpace(r.UserAgent()), ""), 300),
		RequestID: middleware.GetReqID(r.Context())}
	result, rpcErr := h.dispatch(r.Context(), token, actor, req)
	writeRPC(w, http.StatusOK, req.ID, result, rpcErr)
}

func remoteIP(remoteAddr string) string {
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

func acceptsJSON(header string) bool {
	if header == "" {
		return true
	}
	for part := range strings.SplitSeq(header, ",") {
		media, params, err := mime.ParseMediaType(strings.TrimSpace(part))
		if err == nil && params["q"] != "0" && (media == "application/json" || media == "application/*" || media == "*/*") {
			return true
		}
	}
	return false
}

func validRPCID(id json.RawMessage) bool {
	var number json.Number
	var name string
	return id[0] == '"' && json.Unmarshal(id, &name) == nil ||
		json.Unmarshal(id, &number) == nil && number != "" && !strings.ContainsAny(string(number), ".eE")
}

func writeRPC(w http.ResponseWriter, status int, id json.RawMessage, result any, err *rpcError) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(rpcResponse{Version: "2.0", ID: id, Result: result, Error: err})
}

// permits reports whether both the token's scopes and the owner's live role allow a tool.
func permits(token adminTokenAuth, scope api.AdminMcpScope, perm Perm) bool {
	return slices.Contains(token.Scopes, string(scope)) && HasPerm(token.Role, perm)
}

func (h *mcpHandler) dispatch(ctx context.Context, token adminTokenAuth, actor Actor, req rpcRequest) (any, *rpcError) {
	var named struct {
		Name            string          `json:"name"`
		Arguments       json.RawMessage `json:"arguments"`
		URI             string          `json:"uri"`
		ProtocolVersion string          `json:"protocolVersion"`
	}
	if len(req.Params) != 0 {
		params := bytes.TrimSpace(req.Params)
		if len(params) == 0 || params[0] != '{' || json.Unmarshal(params, &named) != nil {
			return nil, &rpcError{-32602, "Invalid params"}
		}
	}
	switch req.Method {
	case "initialize":
		version := mcpProtocolVersion
		if slices.Contains(mcpProtocolVersions, named.ProtocolVersion) {
			version = named.ProtocolVersion
		}
		return obj{"protocolVersion": version, "serverInfo": obj{"name": "hanichi-admin", "version": "1.0.0"},
			"capabilities": obj{"tools": obj{}, "resources": obj{}}, "instructions": mcpInstructions}, nil
	case "ping":
		return obj{}, nil
	case "tools/list":
		visible := []adminTool{}
		for _, t := range h.tools {
			if permits(token, t.scope, t.perm) {
				visible = append(visible, t)
			}
		}
		return obj{"tools": visible}, nil
	case "tools/call":
		for _, t := range h.tools {
			if t.Name != named.Name {
				continue
			}
			if !permits(token, t.scope, t.perm) {
				h.log.WarnContext(ctx, "admin MCP tool denied", "token_id", token.ID, "user_id", token.UserID, "tool", t.Name)
				return toolError("این توکن یا نقش شما دسترسی لازم برای این ابزار را ندارد."), nil
			}
			result, err := t.run(ctx, actor, named.Arguments)
			h.log.InfoContext(ctx, "admin MCP tool call", "token_id", token.ID, "user_id", token.UserID, "tool", t.Name, "success", err == nil)
			if err != nil {
				return toolError(publicToolError(err)), nil
			}
			return toolResult(result)
		}
		return nil, &rpcError{-32602, "Unknown tool"}
	case "resources/list":
		resources := []obj{}
		if permits(token, api.AdminMcpScopeRead, PermOverviewRead) {
			resources = append(resources, obj{"name": "Platform overview", "uri": overviewURI, "mimeType": "application/json"})
		}
		if permits(token, api.AdminMcpScopeRead, PermSystemRead) {
			resources = append(resources, obj{"name": "System health", "uri": healthURI, "mimeType": "application/json"})
		}
		return obj{"resources": resources}, nil
	case "resources/templates/list":
		return obj{"resourceTemplates": []obj{}}, nil
	case "resources/read":
		missing := &rpcError{-32002, "Resource not found"}
		var value any
		var err error
		switch {
		case named.URI == overviewURI && permits(token, api.AdminMcpScopeRead, PermOverviewRead):
			value, err = h.svc.Overview(ctx, actor)
		case named.URI == healthURI && permits(token, api.AdminMcpScopeRead, PermSystemRead):
			value, err = h.svc.SystemHealth(ctx, actor)
		default:
			return nil, missing
		}
		if err != nil {
			return nil, missing
		}
		raw, err := json.Marshal(value)
		if err != nil {
			return nil, &rpcError{-32603, "Internal error"}
		}
		return obj{"contents": []obj{{"uri": named.URI, "mimeType": "application/json", "text": string(raw)}}}, nil
	default:
		return nil, &rpcError{-32601, "Method not found"}
	}
}

func toolResult(result any) (any, *rpcError) {
	raw, err := json.Marshal(result)
	if err != nil {
		return nil, &rpcError{-32603, "Internal error"}
	}
	out := obj{"content": []obj{{"type": "text", "text": string(raw)}}}
	if len(raw) > 0 && raw[0] == '{' {
		out["structuredContent"] = json.RawMessage(raw)
	}
	return out, nil
}

func toolError(message string) obj {
	return obj{"isError": true, "content": []obj{{"type": "text", "text": message}}}
}

func publicToolError(err error) string {
	var e *Error
	switch {
	case errors.As(mapDBError(err), &e):
		if len(e.Fields) > 0 {
			return e.Message + " (" + strings.Join(fieldNames(e.Fields), ", ") + ")"
		}
		return e.Message
	case errors.Is(err, errToolArguments):
		return err.Error()
	default:
		return "عملیات انجام نشد. ورودی‌ها را بررسی کنید."
	}
}

func fieldNames(fields map[string]string) []string {
	names := make([]string, 0, len(fields))
	for name := range fields {
		names = append(names, name)
	}
	slices.Sort(names)
	return names
}
