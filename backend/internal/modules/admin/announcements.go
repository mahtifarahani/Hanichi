package admin

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func announcementItem(r sqlc.AdminListAnnouncementsRow) api.AdminAnnouncementItem {
	out := api.AdminAnnouncementItem{Id: r.ID, Title: r.Title, Body: r.Body, Link: strPtr(r.Link),
		Audience: api.AdminAnnouncementAudience(r.Audience), TargetTeamId: uuidPtr(r.TargetTeamID),
		RecipientCount: int(r.RecipientCount), CreatedByLabel: r.CreatedByLabel, CreatedAt: r.CreatedAt}
	if r.TargetRole.Valid {
		role := api.AdminRole(r.TargetRole.String)
		out.TargetRole = &role
	}
	return out
}

func (s *Service) ListAnnouncements(ctx context.Context, a Actor, p api.AdminListAnnouncementsParams) (api.AdminAnnouncementPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminAnnouncementPage{Items: []api.AdminAnnouncementItem{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermAnnouncementsSend); err != nil {
		return out, err
	}
	rows, err := s.q.AdminListAnnouncements(ctx, sqlc.AdminListAnnouncementsParams{RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountAnnouncements(ctx)
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, announcementItem(r))
	}
	return out, err
}

func validText(s string, max int) bool {
	n := utf8.RuneCountInString(s)
	return n >= 1 && n <= max && !strings.ContainsRune(s, 0)
}

// SendAnnouncement records the announcement and notifies every active recipient in one transaction.
func (s *Service) SendAnnouncement(ctx context.Context, a Actor, in api.AdminAnnouncementCreate) (api.AdminAnnouncementItem, error) {
	if err := a.require(PermAnnouncementsSend); err != nil {
		return api.AdminAnnouncementItem{}, err
	}
	title, body := strings.TrimSpace(in.Title), strings.TrimSpace(in.Body)
	if !validText(title, 200) {
		return api.AdminAnnouncementItem{}, fieldError("title", "عنوان باید بین ۱ تا ۲۰۰ نویسه باشد.")
	}
	if !validText(body, 500) {
		return api.AdminAnnouncementItem{}, fieldError("body", "متن اطلاعیه باید بین ۱ تا ۵۰۰ نویسه باشد.")
	}
	var link pgtype.Text
	if in.Link != nil && strings.TrimSpace(*in.Link) != "" {
		l := strings.TrimSpace(*in.Link)
		// Only in-app paths: no scheme, no protocol-relative or backslash tricks.
		if !validText(l, 300) || !strings.HasPrefix(l, "/") || strings.HasPrefix(l, "//") || strings.ContainsAny(l, "\\ \t\r\n") {
			return api.AdminAnnouncementItem{}, fieldError("link", "پیوند باید مسیری داخل برنامه باشد، مثل /projects.")
		}
		link = pgtype.Text{String: l, Valid: true}
	}
	target := sqlc.AdminAnnouncementTargetUsersParams{Audience: string(in.Audience)}
	switch in.Audience {
	case api.AdminAnnouncementAudienceAll:
	case api.AdminAnnouncementAudienceRole:
		if in.TargetRole == nil || !api.AdminRole(*in.TargetRole).Valid() {
			return api.AdminAnnouncementItem{}, fieldError("targetRole", "نقش گیرندگان را انتخاب کنید.")
		}
		target.TargetRole = enumText(in.TargetRole)
	case api.AdminAnnouncementAudienceGroup:
		if in.TargetTeamId == nil {
			return api.AdminAnnouncementItem{}, fieldError("targetTeamId", "گروه گیرنده را انتخاب کنید.")
		}
		target.TargetTeamID = uuidArg(in.TargetTeamId)
	default:
		return api.AdminAnnouncementItem{}, fieldError("audience", "گیرندگان اطلاعیه معتبر نیست.")
	}
	var out api.AdminAnnouncementItem
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if target.TargetTeamID.Valid {
			if _, err := q.AdminGetGroup(ctx, *in.TargetTeamId); errors.Is(err, pgx.ErrNoRows) {
				return newError(404, "not_found", "گروه پیدا نشد.")
			} else if err != nil {
				return err
			}
		}
		recipients, err := q.AdminAnnouncementTargetUsers(ctx, target)
		if err != nil {
			return err
		}
		if len(recipients) > 0 {
			if _, err := q.AdminInsertAnnouncementNotifications(ctx, sqlc.AdminInsertAnnouncementNotificationsParams{
				Title: title, Body: pgtype.Text{String: body, Valid: true}, Link: link, UserIds: recipients}); err != nil {
				return err
			}
		}
		row, err := q.AdminInsertAnnouncement(ctx, sqlc.AdminInsertAnnouncementParams{Title: title, Body: body, Link: link,
			Audience: string(in.Audience), TargetRole: target.TargetRole, TargetTeamID: target.TargetTeamID,
			RecipientCount: int32(len(recipients)), CreatedBy: pgtype.UUID{Bytes: a.ID, Valid: true},
			CreatedByLabel: truncate(a.Label, 320)})
		if err != nil {
			return err
		}
		out = announcementItem(sqlc.AdminListAnnouncementsRow(row))
		return writeAudit(ctx, q, a, actionAnnouncementSend, "announcement", row.ID.String(), map[string]any{
			"audience": string(in.Audience), "recipients": len(recipients)})
	})
	if err != nil {
		return out, err
	}
	if s.hub != nil {
		s.hub.RefreshAll(context.WithoutCancel(ctx))
	}
	return out, nil
}
