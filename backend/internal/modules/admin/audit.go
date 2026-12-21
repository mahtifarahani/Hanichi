package admin

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

// Audit actions.
const (
	actionUserUpdate          = "user.update"
	actionUserRoleChange      = "user.role_change"
	actionUserSuspend         = "user.suspend"
	actionUserUnsuspend       = "user.unsuspend"
	actionUserSessionsRevoke  = "user.sessions_revoke"
	actionUserDelete          = "user.delete"
	actionProjectDelete       = "project.delete"
	actionSourceRetry         = "source.retry"
	actionGroupUpdate         = "group.update"
	actionGroupRegenerateCode = "group.regenerate_code"
	actionGroupDelete         = "group.delete"
	actionGroupMemberRemove   = "group.member_remove"
	actionGroupOwnerTransfer  = "group.owner_transfer"
	actionGroupReviewDelete   = "group.review_delete"
	actionCommentDelete       = "comment.delete"
	actionCommentRestore      = "comment.restore"
	actionMCPTokenRevoke      = "mcp_token.revoke"
	actionAgentJobExpire      = "agent_job.expire"
	actionJobRetry            = "job.retry"
	actionJobCancel           = "job.cancel"
	actionJobDelete           = "job.delete"
	actionQueuePause          = "queue.pause"
	actionQueueResume         = "queue.resume"
	actionAnnouncementSend    = "announcement.send"
	actionAdminTokenCreate    = "admin_mcp_token.create"
	actionAdminTokenRevoke    = "admin_mcp_token.revoke"
)

// writeAudit appends one audit row with q, which must belong to the transaction that makes the
// change, so the row exists exactly when the change does. details must never hold secrets.
func writeAudit(ctx context.Context, q *sqlc.Queries, a Actor, action, targetType, targetID string, details map[string]any) error {
	if details == nil {
		details = map[string]any{}
	}
	raw, err := json.Marshal(details)
	if err != nil {
		return err
	}
	_, err = q.AdminInsertAuditLog(ctx, sqlc.AdminInsertAuditLogParams{
		ActorID:    pgtype.UUID{Bytes: a.ID, Valid: a.ID != [16]byte{}},
		ActorLabel: truncate(a.Label, 320),
		Action:     action,
		TargetType: targetType,
		TargetID:   pgtype.Text{String: targetID, Valid: targetID != ""},
		Details:    raw,
		Ip:         a.IP,
		UserAgent:  truncate(a.UserAgent, 300),
		RequestID:  truncate(a.RequestID, 200),
	})
	return err
}

func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
