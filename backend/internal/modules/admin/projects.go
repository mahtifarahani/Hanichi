package admin

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	openapi "github.com/oapi-codegen/runtime/types"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func (s *Service) ListProjects(ctx context.Context, a Actor, p api.AdminListProjectsParams) (api.AdminProjectPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminProjectPage{Items: []api.AdminProjectSummary{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermProjectsManage); err != nil {
		return out, err
	}
	filter := sqlc.AdminCountProjectsParams{Q: text(p.Q), Status: enumText(p.Status), UserID: uuidArg(p.UserId),
		HasFailedSources: boolArg(p.HasFailedSources)}
	rows, err := s.q.AdminListProjects(ctx, sqlc.AdminListProjectsParams{Q: filter.Q, Status: filter.Status,
		UserID: filter.UserID, HasFailedSources: filter.HasFailedSources, Sort: sortKey(p.Sort, "createdAt"),
		Descending: descending(p.Order), RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountProjects(ctx, filter)
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, projectSummary(r))
	}
	return out, err
}

func (s *Service) GetProject(ctx context.Context, a Actor, id uuid.UUID) (api.AdminProjectDetail, error) {
	if err := a.require(PermProjectsManage); err != nil {
		return api.AdminProjectDetail{}, err
	}
	r, err := s.q.AdminGetProject(ctx, id)
	if err != nil {
		return api.AdminProjectDetail{}, err
	}
	out := api.AdminProjectDetail{Id: r.ID, UserId: r.UserID, UserName: r.UserName, UserEmail: r.UserEmail,
		Title: r.Title, Goal: r.Goal, Status: api.ProjectStatus(r.Status), SourceCount: int(r.SourceCount),
		FailedSourceCount: int(r.FailedSourceCount), CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt,
		DailyMinutes: intPtr(r.DailyMinutes), StudyDaysPerWeek: intPtr(r.StudyDaysPerWeek),
		AssessmentStatus: strPtr(r.AssessmentStatus), PlanStatus: strPtr(r.PlanStatus),
		DocumentCount: int(r.DocumentCount), TaskCount: int(r.TaskCount), ReadyLessonCount: int(r.ReadyLessonCount),
		FailedLessonCount: int(r.FailedLessonCount), Sources: []api.AdminSourceItem{}}
	if r.TargetDate != nil {
		out.TargetDate = &openapi.Date{Time: *r.TargetDate}
	}
	sources, err := s.q.AdminListProjectSources(ctx, id)
	for _, src := range sources {
		out.Sources = append(out.Sources, sourceItem(sqlc.AdminListSourcesRow(src)))
	}
	return out, err
}

func (s *Service) DeleteProject(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermProjectsManage); err != nil {
		return err
	}
	var files []string
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		project, err := q.AdminGetProject(ctx, id)
		if err != nil {
			return err
		}
		if files, err = q.AdminListProjectUploadPaths(ctx, id); err != nil {
			return err
		}
		if n, err := q.AdminDeleteProject(ctx, id); err != nil {
			return err
		} else if n == 0 {
			return errNotFound
		}
		return writeAudit(ctx, q, a, actionProjectDelete, "project", id.String(), map[string]any{
			"title": project.Title, "ownerId": project.UserID.String()})
	})
	if err != nil {
		return err
	}
	if err := s.files.Remove(files...); err != nil {
		s.log.Warn("admin: remove deleted project's files", "err", err)
	}
	return nil
}

func (s *Service) ListSources(ctx context.Context, a Actor, p api.AdminListSourcesParams) (api.AdminSourcePage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminSourcePage{Items: []api.AdminSourceItem{}, Page: pg.Page, PageSize: pg.Size}
	// Sources are listed for whoever may manage projects or retry failed sources.
	if a.require(PermProjectsManage) != nil && a.require(PermSourcesRetry) != nil {
		return out, errForbidden
	}
	filter := sqlc.AdminCountSourcesParams{Q: text(p.Q), Status: enumText(p.Status), Kind: enumText(p.Kind)}
	rows, err := s.q.AdminListSources(ctx, sqlc.AdminListSourcesParams{Q: filter.Q, Status: filter.Status,
		Kind: filter.Kind, RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountSources(ctx, filter)
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, sourceItem(r))
	}
	return out, err
}

// RetrySource requeues a failed source and enqueues its ingest job in the same transaction.
func (s *Service) RetrySource(ctx context.Context, a Actor, id uuid.UUID) (api.AdminSourceItem, error) {
	if err := a.require(PermSourcesRetry); err != nil {
		return api.AdminSourceItem{}, err
	}
	var out api.AdminSourceItem
	err := s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		src, err := q.AdminGetSource(ctx, id)
		if err != nil {
			return err
		}
		n, err := q.RequeueFailedSource(ctx, sqlc.RequeueFailedSourceParams{ID: id, ProjectID: src.ProjectID, UserID: src.UserID})
		if err != nil {
			return err
		}
		if n == 0 {
			return errSourceNotFailed
		}
		if err := s.jobs.EnqueueIngest(ctx, tx, src.UserID, id); err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionSourceRetry, "source", id.String(), map[string]any{
			"projectId": src.ProjectID.String(), "previousError": src.Error.String}); err != nil {
			return err
		}
		src, err = q.AdminGetSource(ctx, id)
		out = sourceItem(sqlc.AdminListSourcesRow(src))
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		err = errNotFound
	}
	return out, err
}
