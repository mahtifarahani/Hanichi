package admin

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/riverqueue/river"
	"github.com/riverqueue/river/rivertype"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

var errQueueNotFound = newError(404, "not_found", "صف پیدا نشد.")

type riverCount struct {
	queue, state string
	count        int
}

// riverCounts returns the number of River jobs per queue and state.
func (s *Service) riverCounts(ctx context.Context) ([]riverCount, error) {
	rows, err := s.pool.Query(ctx, `SELECT queue, state::text, count(*)::bigint FROM river_job GROUP BY 1, 2 ORDER BY 1, 2`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (riverCount, error) {
		var c riverCount
		var n int64
		err := row.Scan(&c.queue, &c.state, &n)
		c.count = int(n)
		return c, err
	})
}

// cancelUserJobs cancels the user's unfinished River jobs inside tx (args carry user_id).
func (s *Service) cancelUserJobs(ctx context.Context, tx pgx.Tx, userID uuid.UUID) (int, error) {
	rows, err := tx.Query(ctx, `SELECT id FROM river_job
		WHERE args->>'user_id' = $1 AND state IN ('available', 'pending', 'retryable', 'running', 'scheduled')
		ORDER BY id LIMIT 1000`, userID.String())
	if err != nil {
		return 0, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[int64])
	if err != nil {
		return 0, err
	}
	client := s.jobs.Client()
	for _, id := range ids {
		if _, err := client.JobCancelTx(ctx, tx, id); err != nil && !errors.Is(err, rivertype.ErrNotFound) {
			return 0, err
		}
	}
	return len(ids), nil
}

func (s *Service) JobStats(ctx context.Context, a Actor) (api.AdminJobStats, error) {
	out := api.AdminJobStats{Queues: []api.AdminQueueStats{}}
	if err := a.require(PermJobsRead); err != nil {
		return out, err
	}
	counts, err := s.riverCounts(ctx)
	if err != nil {
		return out, err
	}
	index := map[string]int{}
	for _, c := range counts {
		i, ok := index[c.queue]
		if !ok {
			i = len(out.Queues)
			index[c.queue] = i
			out.Queues = append(out.Queues, api.AdminQueueStats{Queue: c.queue})
		}
		q := &out.Queues[i]
		switch c.state {
		case "available", "pending":
			q.Available += c.count
		case "running":
			q.Running += c.count
		case "retryable":
			q.Retryable += c.count
		case "scheduled":
			q.Scheduled += c.count
		case "completed":
			q.Completed += c.count
		case "discarded":
			q.Discarded += c.count
		case "cancelled":
			q.Cancelled += c.count
		}
	}
	return out, nil
}

// safeArgKeys are the job argument fields shown to admins: identifiers and kinds, never content.
var safeArgKeys = []string{"user_id", "project_id", "source_id", "assessment_id", "plan_id", "task_id", "step_id",
	"document_id", "exercise_id", "team_id", "stage", "kind", "tier", "prefer_agent"}

func argsSummary(raw []byte) map[string]string {
	out := map[string]string{}
	var args map[string]any
	if json.Unmarshal(raw, &args) != nil {
		return out
	}
	for key, value := range args {
		if !slices.Contains(safeArgKeys, key) {
			continue
		}
		switch v := value.(type) {
		case string:
			if len(v) <= 100 {
				out[key] = v
			}
		case bool:
			out[key] = strconv.FormatBool(v)
		case float64:
			out[key] = strconv.FormatFloat(v, 'f', -1, 64)
		}
	}
	return out
}

func jobItem(j *rivertype.JobRow) api.AdminJob {
	out := api.AdminJob{Id: strconv.FormatInt(j.ID, 10), Kind: j.Kind, Queue: j.Queue, State: api.AdminJobState(j.State),
		Attempt: j.Attempt, MaxAttempts: j.MaxAttempts, CreatedAt: j.CreatedAt, ScheduledAt: j.ScheduledAt,
		AttemptedAt: j.AttemptedAt, FinalizedAt: j.FinalizedAt, ArgsSummary: argsSummary(j.EncodedArgs)}
	if n := len(j.Errors); n > 0 {
		msg := truncate(j.Errors[n-1].Error, 500)
		out.LastError = &msg
	}
	return out
}

func (s *Service) ListJobs(ctx context.Context, a Actor, p api.AdminListJobsParams) (api.AdminJobList, error) {
	out := api.AdminJobList{Items: []api.AdminJob{}}
	if err := a.require(PermJobsRead); err != nil {
		return out, err
	}
	limit := limitOf(p.Limit)
	params := river.NewJobListParams().OrderBy(river.JobListOrderByID, river.SortOrderDesc).First(limit)
	if p.State != nil {
		if !p.State.Valid() {
			return out, fieldError("state", "وضعیت کار معتبر نیست.")
		}
		params = params.States(rivertype.JobState(*p.State))
	}
	if p.Queue != nil && *p.Queue != "" {
		params = params.Queues(*p.Queue)
	}
	if p.Kind != nil && *p.Kind != "" {
		params = params.Kinds(*p.Kind)
	}
	if p.Cursor != nil && *p.Cursor != "" {
		var cursor river.JobListCursor
		if err := cursor.UnmarshalText([]byte(*p.Cursor)); err != nil {
			return out, fieldError("cursor", "نشانگر صفحه معتبر نیست.")
		}
		params = params.After(&cursor)
	}
	res, err := s.jobs.Client().JobList(ctx, params)
	if err != nil {
		return out, err
	}
	for _, j := range res.Jobs {
		out.Items = append(out.Items, jobItem(j))
	}
	if len(res.Jobs) == limit && res.LastCursor != nil {
		if text, err := res.LastCursor.MarshalText(); err == nil {
			cursor := string(text)
			out.NextCursor = &cursor
		}
	}
	return out, nil
}

func parseJobID(raw string) (int64, error) {
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		return 0, errNotFound
	}
	return id, nil
}

// JobAction retries, cancels or deletes one River job ("retry", "cancel", "delete").
func (s *Service) JobAction(ctx context.Context, a Actor, rawID, action string) error {
	if err := a.require(PermJobsManage); err != nil {
		return err
	}
	id, err := parseJobID(rawID)
	if err != nil {
		return err
	}
	client := s.jobs.Client()
	return s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		job, err := client.JobGetTx(ctx, tx, id)
		if errors.Is(err, rivertype.ErrNotFound) {
			return errNotFound
		}
		if err != nil {
			return err
		}
		var auditAction string
		switch action {
		case "retry":
			if job.State == rivertype.JobStateRunning {
				return errJobState
			}
			_, err = client.JobRetryTx(ctx, tx, id)
			auditAction = actionJobRetry
		case "cancel":
			if slices.Contains([]rivertype.JobState{rivertype.JobStateCompleted, rivertype.JobStateCancelled, rivertype.JobStateDiscarded}, job.State) {
				return errJobState
			}
			_, err = client.JobCancelTx(ctx, tx, id)
			auditAction = actionJobCancel
		case "delete":
			if job.State == rivertype.JobStateRunning {
				return errJobState
			}
			_, err = client.JobDeleteTx(ctx, tx, id)
			auditAction = actionJobDelete
		default:
			return errNotFound
		}
		if errors.Is(err, rivertype.ErrNotFound) {
			return errNotFound
		}
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, auditAction, "job", rawID, map[string]any{
			"kind": job.Kind, "queue": job.Queue, "previousState": string(job.State)})
	})
}

func (s *Service) ListQueues(ctx context.Context, a Actor) (api.AdminQueueList, error) {
	out := api.AdminQueueList{Items: []api.AdminQueue{}}
	if err := a.require(PermJobsRead); err != nil {
		return out, err
	}
	res, err := s.jobs.Client().QueueList(ctx, river.NewQueueListParams().First(100))
	if err != nil {
		return out, err
	}
	for _, q := range res.Queues {
		out.Items = append(out.Items, api.AdminQueue{Name: q.Name, PausedAt: q.PausedAt, CreatedAt: q.CreatedAt, UpdatedAt: q.UpdatedAt})
	}
	return out, nil
}

// QueueAction pauses or resumes one queue ("pause", "resume").
func (s *Service) QueueAction(ctx context.Context, a Actor, name, action string) error {
	if err := a.require(PermJobsManage); err != nil {
		return err
	}
	if name == "" || name == "*" || len(name) > 100 {
		return errQueueNotFound
	}
	client := s.jobs.Client()
	return s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		if _, err := client.QueueGetTx(ctx, tx, name); errors.Is(err, rivertype.ErrNotFound) {
			return errQueueNotFound
		} else if err != nil {
			return err
		}
		var err error
		auditAction := actionQueuePause
		if action == "resume" {
			auditAction = actionQueueResume
			err = client.QueueResumeTx(ctx, tx, name, nil)
		} else {
			err = client.QueuePauseTx(ctx, tx, name, nil)
		}
		if errors.Is(err, rivertype.ErrNotFound) {
			return errQueueNotFound
		}
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, auditAction, "queue", name, nil)
	})
}
