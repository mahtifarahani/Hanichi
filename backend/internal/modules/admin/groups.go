package admin

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func groupSummary(r sqlc.AdminListGroupsRow) api.AdminGroupSummary {
	return api.AdminGroupSummary{Id: r.ID, Name: r.Name, Code: r.Code, Category: api.GroupCategory(r.Category),
		Access: api.GroupAccess(r.Access), Visibility: api.TeamVisibility(r.Visibility), MemberCount: int(r.MemberCount),
		ProjectCount: int(r.ProjectCount), PendingJoinRequests: int(r.PendingJoinRequests), AvgRating: r.AvgRating,
		RatingCount: int(r.RatingCount), OwnerName: nonEmpty(r.OwnerName), OwnerEmail: nonEmpty(r.OwnerEmail),
		CreatedAt: r.CreatedAt}
}

func (s *Service) ListGroups(ctx context.Context, a Actor, p api.AdminListGroupsParams) (api.AdminGroupPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminGroupPage{Items: []api.AdminGroupSummary{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermGroupsModerate); err != nil {
		return out, err
	}
	filter := sqlc.AdminCountGroupsParams{Q: text(p.Q), Category: enumText(p.Category), Access: enumText(p.Access)}
	rows, err := s.q.AdminListGroups(ctx, sqlc.AdminListGroupsParams{Q: filter.Q, Category: filter.Category,
		Access: filter.Access, Sort: sortKey(p.Sort, "createdAt"), Descending: descending(p.Order),
		RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountGroups(ctx, filter)
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, groupSummary(r))
	}
	return out, err
}

func (s *Service) GetGroup(ctx context.Context, a Actor, id uuid.UUID) (api.AdminGroupDetail, error) {
	if err := a.require(PermGroupsModerate); err != nil {
		return api.AdminGroupDetail{}, err
	}
	return s.groupDetail(ctx, s.q, id)
}

func (s *Service) groupDetail(ctx context.Context, q *sqlc.Queries, id uuid.UUID) (api.AdminGroupDetail, error) {
	g, err := q.AdminGetGroup(ctx, id)
	if err != nil {
		return api.AdminGroupDetail{}, err
	}
	sum := groupSummary(sqlc.AdminListGroupsRow{ID: g.ID, Name: g.Name, Code: g.Code, Category: g.Category,
		Access: g.Access, Visibility: g.Visibility, MemberCount: g.MemberCount, ProjectCount: g.ProjectCount,
		PendingJoinRequests: g.PendingJoinRequests, AvgRating: g.AvgRating, RatingCount: g.RatingCount,
		OwnerName: g.OwnerName, OwnerEmail: g.OwnerEmail, CreatedAt: g.CreatedAt})
	out := api.AdminGroupDetail{Id: sum.Id, Name: sum.Name, Code: sum.Code, Category: sum.Category, Access: sum.Access,
		Visibility: sum.Visibility, MemberCount: sum.MemberCount, ProjectCount: sum.ProjectCount,
		PendingJoinRequests: sum.PendingJoinRequests, AvgRating: sum.AvgRating, RatingCount: sum.RatingCount,
		OwnerName: sum.OwnerName, OwnerEmail: sum.OwnerEmail, CreatedAt: sum.CreatedAt,
		Description: strPtr(g.Description), Members: []api.AdminGroupMember{}, Projects: []api.AdminGroupProject{}}
	members, err := q.AdminListGroupMembers(ctx, id)
	if err != nil {
		return out, err
	}
	for _, m := range members {
		out.Members = append(out.Members, api.AdminGroupMember{UserId: m.UserID, Name: m.Name, Email: m.Email,
			Role: api.TeamRole(m.Role), JoinedAt: m.JoinedAt})
	}
	projects, err := q.AdminListGroupProjects(ctx, id)
	for _, p := range projects {
		out.Projects = append(out.Projects, api.AdminGroupProject{Id: p.ID, Title: p.Title, CreatedAt: p.CreatedAt})
	}
	return out, err
}

func (s *Service) UpdateGroup(ctx context.Context, a Actor, id uuid.UUID, in api.AdminGroupPatch) (api.AdminGroupDetail, error) {
	if err := a.require(PermGroupsModerate); err != nil {
		return api.AdminGroupDetail{}, err
	}
	params := sqlc.AdminUpdateGroupParams{ID: id}
	changed := []string{}
	if in.Name != nil {
		name := strings.TrimSpace(*in.Name)
		if name == "" || utf8.RuneCountInString(name) > 80 || strings.ContainsRune(name, 0) {
			return api.AdminGroupDetail{}, fieldError("name", "نام گروه باید بین ۱ تا ۸۰ نویسه باشد.")
		}
		params.Name = pgtype.Text{String: name, Valid: true}
		changed = append(changed, "name")
	}
	if in.Description != nil {
		desc := strings.TrimSpace(*in.Description)
		if utf8.RuneCountInString(desc) > 600 || strings.ContainsRune(desc, 0) {
			return api.AdminGroupDetail{}, fieldError("description", "توضیح گروه حداکثر ۶۰۰ نویسه است.")
		}
		params.SetDescription = true
		params.Description = pgtype.Text{String: desc, Valid: desc != ""}
		changed = append(changed, "description")
	}
	if in.Category != nil {
		if !in.Category.Valid() {
			return api.AdminGroupDetail{}, fieldError("category", "دستهٔ گروه معتبر نیست.")
		}
		params.Category = enumText(in.Category)
		changed = append(changed, "category")
	}
	if in.Access != nil {
		if !in.Access.Valid() {
			return api.AdminGroupDetail{}, fieldError("access", "نوع دسترسی گروه معتبر نیست.")
		}
		params.Access = enumText(in.Access)
		changed = append(changed, "access")
	}
	var out api.AdminGroupDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		n, err := q.AdminUpdateGroup(ctx, params)
		if err != nil {
			return err
		}
		if n == 0 {
			return errNotFound
		}
		if err := writeAudit(ctx, q, a, actionGroupUpdate, "group", id.String(), map[string]any{"fields": changed}); err != nil {
			return err
		}
		out, err = s.groupDetail(ctx, q, id)
		return err
	})
	return out, err
}

func (s *Service) RegenerateGroupCode(ctx context.Context, a Actor, id uuid.UUID) (api.AdminGroupCode, error) {
	if err := a.require(PermGroupsModerate); err != nil {
		return api.AdminGroupCode{}, err
	}
	var code string
	var err error
	for range 5 { // a fresh code may collide with another group's
		err = s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
			var err error
			if code, err = q.AdminRegenerateGroupCode(ctx, id); err != nil {
				return err
			}
			return writeAudit(ctx, q, a, actionGroupRegenerateCode, "group", id.String(), nil)
		})
		var pgErr *pgconn.PgError
		if !errors.As(err, &pgErr) || pgErr.Code != "23505" {
			break
		}
	}
	return api.AdminGroupCode{Code: code}, err
}

func (s *Service) DeleteGroup(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermGroupsModerate); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		g, err := q.AdminGetGroup(ctx, id)
		if err != nil {
			return err
		}
		if _, err := q.AdminDeleteGroup(ctx, id); err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionGroupDelete, "group", id.String(), map[string]any{"name": g.Name, "code": g.Code})
	})
}

func (s *Service) RemoveGroupMember(ctx context.Context, a Actor, teamID, userID uuid.UUID) error {
	if err := a.require(PermGroupsModerate); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		m, err := q.AdminGetGroupMember(ctx, sqlc.AdminGetGroupMemberParams{TeamID: teamID, UserID: userID})
		if err != nil {
			return err
		}
		if _, err := q.AdminDeleteGroupMember(ctx, sqlc.AdminDeleteGroupMemberParams{TeamID: teamID, UserID: userID}); err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionGroupMemberRemove, "group", teamID.String(),
			map[string]any{"userId": userID.String(), "role": m.Role})
	})
}

func (s *Service) TransferGroupOwner(ctx context.Context, a Actor, teamID, userID uuid.UUID) (api.AdminGroupDetail, error) {
	if err := a.require(PermGroupsModerate); err != nil {
		return api.AdminGroupDetail{}, err
	}
	var out api.AdminGroupDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if _, err := q.AdminGetGroupMember(ctx, sqlc.AdminGetGroupMemberParams{TeamID: teamID, UserID: userID}); errors.Is(err, pgx.ErrNoRows) {
			return fieldError("userId", "مالک جدید باید عضو گروه باشد.")
		} else if err != nil {
			return err
		}
		if _, err := q.AdminTransferGroupOwner(ctx, sqlc.AdminTransferGroupOwnerParams{TeamID: teamID, NewOwnerID: userID}); err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionGroupOwnerTransfer, "group", teamID.String(),
			map[string]any{"newOwnerId": userID.String()}); err != nil {
			return err
		}
		var err error
		out, err = s.groupDetail(ctx, q, teamID)
		return err
	})
	return out, err
}

func (s *Service) ListGroupReviews(ctx context.Context, a Actor, id uuid.UUID) (api.AdminGroupReviewList, error) {
	out := api.AdminGroupReviewList{Items: []api.AdminGroupReview{}}
	if err := a.require(PermGroupsModerate); err != nil {
		return out, err
	}
	if _, err := s.q.AdminGetGroup(ctx, id); err != nil {
		return out, err
	}
	rows, err := s.q.AdminListGroupReviews(ctx, id)
	for _, r := range rows {
		out.Items = append(out.Items, api.AdminGroupReview{UserId: r.UserID, UserName: r.UserName, UserEmail: r.UserEmail,
			Stars: int(r.Stars), Comment: strPtr(r.Comment), CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt})
	}
	return out, err
}

func (s *Service) DeleteGroupReview(ctx context.Context, a Actor, teamID, userID uuid.UUID) error {
	if err := a.require(PermGroupsModerate); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		n, err := q.AdminDeleteGroupReview(ctx, sqlc.AdminDeleteGroupReviewParams{TeamID: teamID, UserID: userID})
		if err != nil {
			return err
		}
		if n == 0 {
			return errNotFound
		}
		return writeAudit(ctx, q, a, actionGroupReviewDelete, "group", teamID.String(), map[string]any{"userId": userID.String()})
	})
}
