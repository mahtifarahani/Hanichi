package admin

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/auth"
)

func encodeAuditCursor(at time.Time, id uuid.UUID) string {
	return base64.RawURLEncoding.EncodeToString([]byte(at.UTC().Format(time.RFC3339Nano) + "|" + id.String()))
}

func decodeAuditCursor(raw string) (time.Time, uuid.UUID, bool) {
	b, err := base64.RawURLEncoding.DecodeString(raw)
	if err != nil {
		return time.Time{}, uuid.Nil, false
	}
	at, id, ok := strings.Cut(string(b), "|")
	if !ok {
		return time.Time{}, uuid.Nil, false
	}
	t, err := time.Parse(time.RFC3339Nano, at)
	if err != nil {
		return time.Time{}, uuid.Nil, false
	}
	u, err := uuid.Parse(id)
	return t, u, err == nil
}

// ListAuditLogs pages newest first. Moderators only see their own actions.
func (s *Service) ListAuditLogs(ctx context.Context, a Actor, p api.AdminListAuditLogsParams) (api.AdminAuditLogList, error) {
	out := api.AdminAuditLogList{Items: []api.AdminAuditLogItem{}}
	if err := a.require(PermAuditRead); err != nil {
		return out, err
	}
	limit := limitOf(p.Limit)
	params := sqlc.AdminListAuditLogsParams{Action: text(p.Action), TargetType: text(p.TargetType),
		ActorID: uuidArg(p.ActorId), FromTime: p.From, ToTime: p.To, RowLimit: int32(limit)}
	if a.Role == auth.RoleModerator {
		params.ActorID = pgtype.UUID{Bytes: a.ID, Valid: true}
	}
	if p.Cursor != nil && *p.Cursor != "" {
		at, id, ok := decodeAuditCursor(*p.Cursor)
		if !ok {
			return out, fieldError("cursor", "نشانگر صفحه معتبر نیست.")
		}
		params.CursorCreatedAt = &at
		params.CursorID = pgtype.UUID{Bytes: id, Valid: true}
	}
	rows, err := s.q.AdminListAuditLogs(ctx, params)
	if err != nil {
		return out, err
	}
	for _, r := range rows {
		details := map[string]any{}
		_ = json.Unmarshal(r.Details, &details)
		out.Items = append(out.Items, api.AdminAuditLogItem{Id: r.ID, ActorId: uuidPtr(r.ActorID), ActorLabel: r.ActorLabel,
			Action: r.Action, TargetType: r.TargetType, TargetId: strPtr(r.TargetID), Details: details,
			Ip: nonEmpty(r.Ip), UserAgent: strPtr(r.UserAgent), RequestId: strPtr(r.RequestID), CreatedAt: r.CreatedAt})
	}
	if len(rows) == limit {
		last := rows[len(rows)-1]
		cursor := encodeAuditCursor(last.CreatedAt, last.ID)
		out.NextCursor = &cursor
	}
	return out, nil
}
