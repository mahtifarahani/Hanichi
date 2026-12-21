package admin

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func commentItem(r sqlc.AdminListCommentsRow) api.AdminCommentItem {
	return api.AdminCommentItem{Id: r.ID, AuthorId: r.AuthorID, AuthorName: r.AuthorName, AuthorEmail: r.AuthorEmail,
		TeamId: uuidPtr(r.TeamID), TeamName: strPtr(r.TeamName), ProjectId: r.ProjectID, ProjectTitle: r.ProjectTitle,
		StepTitle: r.StepTitle, Kind: api.AdminCommentItemKind(r.Kind), Visibility: api.AdminCommentItemVisibility(r.Visibility),
		Body: r.Body, Resolved: r.Resolved, DeletedAt: r.DeletedAt, CreatedAt: r.CreatedAt}
}

func (s *Service) ListComments(ctx context.Context, a Actor, p api.AdminListCommentsParams) (api.AdminCommentPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminCommentPage{Items: []api.AdminCommentItem{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermContentModerate); err != nil {
		return out, err
	}
	includeDeleted := p.IncludeDeleted != nil && *p.IncludeDeleted
	rows, err := s.q.AdminListComments(ctx, sqlc.AdminListCommentsParams{Q: text(p.Q), Kind: enumText(p.Kind),
		IncludeDeleted: includeDeleted, TeamID: uuidArg(p.TeamId), RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountComments(ctx, sqlc.AdminCountCommentsParams{Q: text(p.Q), Kind: enumText(p.Kind),
		IncludeDeleted: includeDeleted, TeamID: uuidArg(p.TeamId)})
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, commentItem(r))
	}
	return out, err
}

// DeleteComment soft-deletes a comment and its replies.
func (s *Service) DeleteComment(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermContentModerate); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		c, err := q.AdminGetComment(ctx, id)
		if err != nil {
			return err
		}
		n, err := q.AdminSoftDeleteComment(ctx, id)
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionCommentDelete, "comment", id.String(), map[string]any{
			"authorId": c.AuthorID.String(), "projectId": c.ProjectID.String(), "hidden": n})
	})
}

func (s *Service) RestoreComment(ctx context.Context, a Actor, id uuid.UUID) (api.AdminCommentItem, error) {
	if err := a.require(PermContentModerate); err != nil {
		return api.AdminCommentItem{}, err
	}
	var out api.AdminCommentItem
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if _, err := q.AdminGetComment(ctx, id); err != nil {
			return err
		}
		if _, err := q.AdminRestoreComment(ctx, id); err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionCommentRestore, "comment", id.String(), nil); err != nil {
			return err
		}
		c, err := q.AdminGetComment(ctx, id)
		out = commentItem(sqlc.AdminListCommentsRow(c))
		return err
	})
	return out, err
}
