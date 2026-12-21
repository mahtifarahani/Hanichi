package admin

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

type obj = map[string]any

type adminTool struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	InputSchema obj    `json:"inputSchema"`
	Annotations obj    `json:"annotations,omitempty"`
	scope       api.AdminMcpScope
	perm        Perm
	run         func(context.Context, Actor, json.RawMessage) (any, error)
}

var errToolArguments = errors.New("آرگومان‌های ابزار معتبر نیستند.")

func object(properties obj, required ...string) obj {
	if properties == nil {
		properties = obj{}
	}
	out := obj{"type": "object", "properties": properties, "additionalProperties": false}
	if len(required) != 0 {
		out["required"] = required
	}
	return out
}

func enum(values ...string) obj { return obj{"type": "string", "enum": values} }

var (
	idField     = obj{"type": "string", "format": "uuid"}
	textField   = obj{"type": "string"}
	boolField   = obj{"type": "boolean"}
	pageFields  = obj{"page": obj{"type": "integer", "minimum": 1}, "pageSize": obj{"type": "integer", "minimum": 1, "maximum": 100}}
	cursorField = obj{"type": "string", "description": "nextCursor from the previous page"}
	limitField  = obj{"type": "integer", "minimum": 1, "maximum": 100}
	daysField   = obj{"type": "integer", "enum": []int{7, 30, 90}}
)

func with(base obj, extra obj) obj {
	out := obj{}
	for k, v := range base {
		out[k] = v
	}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

// bind decodes the tool arguments strictly into T and calls fn.
func bind[T any](name, description string, scope api.AdminMcpScope, perm Perm, input obj,
	fn func(context.Context, Actor, T) (any, error)) adminTool {
	annotations := obj{"readOnlyHint": scope == api.AdminMcpScopeRead}
	if scope != api.AdminMcpScopeRead {
		annotations["destructiveHint"] = true
	}
	return adminTool{Name: name, Description: description, InputSchema: input, Annotations: annotations,
		scope: scope, perm: perm,
		run: func(ctx context.Context, a Actor, raw json.RawMessage) (any, error) {
			var args T
			if len(bytes.TrimSpace(raw)) == 0 {
				raw = json.RawMessage("{}")
			}
			if trimmed := bytes.TrimSpace(raw); trimmed[0] != '{' {
				return nil, errToolArguments
			}
			d := json.NewDecoder(bytes.NewReader(raw))
			d.DisallowUnknownFields()
			if err := d.Decode(&args); err != nil {
				return nil, errToolArguments
			}
			return fn(ctx, a, args)
		}}
}

type noArgs struct{}

type userArgs struct {
	UserID uuid.UUID `json:"userId"`
}

type idArgs struct {
	ID uuid.UUID `json:"id"`
}

type jobArgs struct {
	JobID string `json:"jobId"`
}

type queueArgs struct {
	Name string `json:"name"`
}

type daysArgs struct {
	Days *int `json:"days"`
}

type suspendArgs struct {
	UserID          uuid.UUID `json:"userId"`
	Reason          string    `json:"reason"`
	RevokeMcpTokens *bool     `json:"revokeMcpTokens"`
	CancelJobs      *bool     `json:"cancelJobs"`
}

type revokeSessionsArgs struct {
	UserID    uuid.UUID  `json:"userId"`
	SessionID *uuid.UUID `json:"sessionId"`
}

func requireID(id uuid.UUID) error {
	if id == uuid.Nil {
		return errToolArguments
	}
	return nil
}

func adminTools(s *Service) []adminTool {
	read, moderate, ops, write := api.AdminMcpScopeRead, api.AdminMcpScopeModerate, api.AdminMcpScopeOps, api.AdminMcpScopeWrite
	done := obj{"ok": true}
	return []adminTool{
		bind("admin_get_overview", "Platform totals: users, projects, groups, today's AI usage, background jobs and storage.",
			read, PermOverviewRead, object(nil),
			func(ctx context.Context, a Actor, _ noArgs) (any, error) { return s.Overview(ctx, a) }),
		bind("admin_get_system_health", "Database, worker queues, TTS, storage, realtime connections and read-only runtime settings (never secrets).",
			read, PermSystemRead, object(nil),
			func(ctx context.Context, a Actor, _ noArgs) (any, error) { return s.SystemHealth(ctx, a) }),
		bind("admin_list_users", "Search and page through user accounts.", read, PermUsersRead,
			object(with(pageFields, obj{"q": textField, "role": enum("user", "moderator", "admin", "super_admin"),
				"status": enum("active", "suspended"), "onboarded": boolField,
				"createdFrom": obj{"type": "string", "format": "date-time"}, "createdTo": obj{"type": "string", "format": "date-time"},
				"sort": enum("createdAt", "lastLoginAt", "name"), "order": enum("asc", "desc")})),
			func(ctx context.Context, a Actor, p api.AdminListUsersParams) (any, error) {
				return s.ListUsers(ctx, a, p)
			}),
		bind("admin_get_user", "One account in detail: role, suspension, counts, AI usage and masked AI settings.", read, PermUsersRead,
			object(obj{"userId": idField}, "userId"),
			func(ctx context.Context, a Actor, p userArgs) (any, error) {
				if err := requireID(p.UserID); err != nil {
					return nil, err
				}
				return s.GetUser(ctx, a, p.UserID)
			}),
		bind("admin_suspend_user", "Suspend an account (signs it out everywhere). Optionally revoke its MCP tokens and cancel its jobs.",
			write, PermUsersSuspend,
			object(obj{"userId": idField, "reason": obj{"type": "string", "minLength": 1, "maxLength": 500},
				"revokeMcpTokens": boolField, "cancelJobs": boolField}, "userId", "reason"),
			func(ctx context.Context, a Actor, p suspendArgs) (any, error) {
				if err := requireID(p.UserID); err != nil {
					return nil, err
				}
				return s.SuspendUser(ctx, a, p.UserID, api.AdminSuspendRequest{Reason: p.Reason,
					RevokeMcpTokens: p.RevokeMcpTokens, CancelJobs: p.CancelJobs})
			}),
		bind("admin_unsuspend_user", "Lift an account's suspension.", write, PermUsersSuspend,
			object(obj{"userId": idField}, "userId"),
			func(ctx context.Context, a Actor, p userArgs) (any, error) {
				if err := requireID(p.UserID); err != nil {
					return nil, err
				}
				return s.UnsuspendUser(ctx, a, p.UserID)
			}),
		bind("admin_revoke_user_sessions", "Sign a user out: of every session, or only of sessionId.", write, PermUsersSessions,
			object(obj{"userId": idField, "sessionId": idField}, "userId"),
			func(ctx context.Context, a Actor, p revokeSessionsArgs) (any, error) {
				if err := requireID(p.UserID); err != nil {
					return nil, err
				}
				return done, s.RevokeUserSessions(ctx, a, p.UserID, p.SessionID)
			}),
		bind("admin_list_projects", "Search and page through learning projects.", read, PermProjectsManage,
			object(with(pageFields, obj{"q": textField, "userId": idField, "hasFailedSources": boolField,
				"status": enum("draft", "assessing", "planned", "active", "queued", "archived"),
				"sort":   enum("createdAt", "title"), "order": enum("asc", "desc")})),
			func(ctx context.Context, a Actor, p api.AdminListProjectsParams) (any, error) {
				return s.ListProjects(ctx, a, p)
			}),
		bind("admin_list_sources", "Search and page through project sources, e.g. status=failed.", read, PermSourcesRetry,
			object(with(pageFields, obj{"q": textField, "status": enum("queued", "processing", "ready", "failed"),
				"kind": enum("url", "pdf", "text")})),
			func(ctx context.Context, a Actor, p api.AdminListSourcesParams) (any, error) {
				return s.ListSources(ctx, a, p)
			}),
		bind("admin_retry_source", "Requeue a failed source for ingestion.", ops, PermSourcesRetry,
			object(obj{"id": idField}, "id"),
			func(ctx context.Context, a Actor, p idArgs) (any, error) {
				if err := requireID(p.ID); err != nil {
					return nil, err
				}
				return s.RetrySource(ctx, a, p.ID)
			}),
		bind("admin_list_groups", "Search and page through learning groups.", read, PermGroupsModerate,
			object(with(pageFields, obj{"q": textField, "category": textField, "access": enum("public", "private"),
				"sort": enum("createdAt", "memberCount", "rating"), "order": enum("asc", "desc")})),
			func(ctx context.Context, a Actor, p api.AdminListGroupsParams) (any, error) {
				return s.ListGroups(ctx, a, p)
			}),
		bind("admin_get_group", "One group with its members and shared projects.", read, PermGroupsModerate,
			object(obj{"id": idField}, "id"),
			func(ctx context.Context, a Actor, p idArgs) (any, error) {
				if err := requireID(p.ID); err != nil {
					return nil, err
				}
				return s.GetGroup(ctx, a, p.ID)
			}),
		bind("admin_list_comments", "Search and page through step comments and questions for moderation.", read, PermContentModerate,
			object(with(pageFields, obj{"q": textField, "kind": enum("comment", "question"), "includeDeleted": boolField, "teamId": idField})),
			func(ctx context.Context, a Actor, p api.AdminListCommentsParams) (any, error) {
				return s.ListComments(ctx, a, p)
			}),
		bind("admin_delete_comment", "Hide a comment and its replies (soft delete; can be restored).", moderate, PermContentModerate,
			object(obj{"id": idField}, "id"),
			func(ctx context.Context, a Actor, p idArgs) (any, error) {
				if err := requireID(p.ID); err != nil {
					return nil, err
				}
				return done, s.DeleteComment(ctx, a, p.ID)
			}),
		bind("admin_restore_comment", "Restore a hidden comment.", moderate, PermContentModerate,
			object(obj{"id": idField}, "id"),
			func(ctx context.Context, a Actor, p idArgs) (any, error) {
				if err := requireID(p.ID); err != nil {
					return nil, err
				}
				return s.RestoreComment(ctx, a, p.ID)
			}),
		bind("admin_get_ai_usage", "AI requests and tokens per day and the heaviest users over 7, 30 or 90 days.", read, PermAIRead,
			object(obj{"days": daysField}),
			func(ctx context.Context, a Actor, p daysArgs) (any, error) {
				days := 30
				if p.Days != nil {
					days = *p.Days
				}
				return s.AIUsage(ctx, a, days)
			}),
		bind("admin_list_jobs", "Page through background (River) jobs, newest first.", read, PermJobsRead,
			object(obj{"state": enum("available", "pending", "running", "retryable", "scheduled", "completed", "discarded", "cancelled"),
				"queue": textField, "kind": textField, "cursor": cursorField, "limit": limitField}),
			func(ctx context.Context, a Actor, p api.AdminListJobsParams) (any, error) {
				return s.ListJobs(ctx, a, p)
			}),
		bind("admin_retry_job", "Make a background job available to run again now.", ops, PermJobsManage,
			object(obj{"jobId": textField}, "jobId"),
			func(ctx context.Context, a Actor, p jobArgs) (any, error) {
				return done, s.JobAction(ctx, a, p.JobID, "retry")
			}),
		bind("admin_cancel_job", "Cancel a background job that has not finished.", ops, PermJobsManage,
			object(obj{"jobId": textField}, "jobId"),
			func(ctx context.Context, a Actor, p jobArgs) (any, error) {
				return done, s.JobAction(ctx, a, p.JobID, "cancel")
			}),
		bind("admin_list_queues", "Background job queues and whether they are paused.", read, PermJobsRead, object(nil),
			func(ctx context.Context, a Actor, _ noArgs) (any, error) { return s.ListQueues(ctx, a) }),
		bind("admin_pause_queue", "Pause a background job queue.", ops, PermJobsManage,
			object(obj{"name": textField}, "name"),
			func(ctx context.Context, a Actor, p queueArgs) (any, error) {
				return done, s.QueueAction(ctx, a, p.Name, "pause")
			}),
		bind("admin_resume_queue", "Resume a paused background job queue.", ops, PermJobsManage,
			object(obj{"name": textField}, "name"),
			func(ctx context.Context, a Actor, p queueArgs) (any, error) {
				return done, s.QueueAction(ctx, a, p.Name, "resume")
			}),
		bind("admin_send_announcement", "Send an in-app announcement to everyone, one role, or one group's members. Persian text.",
			write, PermAnnouncementsSend,
			object(obj{"title": obj{"type": "string", "minLength": 1, "maxLength": 200},
				"body":     obj{"type": "string", "minLength": 1, "maxLength": 500},
				"link":     obj{"type": "string", "description": "In-app path, e.g. /projects"},
				"audience": enum("all", "role", "group"), "targetRole": enum("user", "moderator", "admin", "super_admin"),
				"targetTeamId": idField}, "title", "body", "audience"),
			func(ctx context.Context, a Actor, p api.AdminAnnouncementCreate) (any, error) {
				return s.SendAnnouncement(ctx, a, p)
			}),
		bind("admin_list_audit_logs", "Page through the admin audit log, newest first.", read, PermAuditRead,
			object(obj{"action": textField, "targetType": textField, "actorId": idField,
				"from": obj{"type": "string", "format": "date-time"}, "to": obj{"type": "string", "format": "date-time"},
				"cursor": cursorField, "limit": limitField}),
			func(ctx context.Context, a Actor, p api.AdminListAuditLogsParams) (any, error) {
				return s.ListAuditLogs(ctx, a, p)
			}),
	}
}
