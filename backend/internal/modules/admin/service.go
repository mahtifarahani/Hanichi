package admin

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/config"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/filestore"
	"github.com/mahtifarahani/hanichi/backend/internal/jobs"
	"github.com/mahtifarahani/hanichi/backend/internal/realtime"
)

// Actor is the staff member behind an admin operation, from a session cookie or an admin MCP token.
type Actor struct {
	ID    uuid.UUID
	Email string
	Role  string
	// Label is the audit snapshot of who acted: the email, or "<email> (mcp:<token name>)".
	Label     string
	IP        string
	UserAgent string
	RequestID string
}

// require fails with 403 unless the actor's role grants perm.
func (a Actor) require(perm Perm) error {
	if !HasPerm(a.Role, perm) {
		return errForbidden
	}
	return nil
}

// Service implements the admin operations shared by the REST API and the admin MCP server.
type Service struct {
	pool  *pgxpool.Pool
	q     *sqlc.Queries
	jobs  *jobs.Inserter
	hub   *realtime.Hub
	cfg   config.Config
	files filestore.Store
	log   *slog.Logger
	http  *http.Client
	// mcpURL is the public URL of the admin MCP endpoint.
	mcpURL string
	// inviteCodeSet reports whether REGISTRATION_INVITE_CODE is configured; its value is never read here.
	inviteCodeSet func() bool

	// dirSizeMu caches uploadDirSize for 60s so health/overview/MCP calls don't repeatedly walk disk.
	dirSizeMu       sync.Mutex
	dirSizeCachedAt time.Time
	dirSizeBytes    int64
}

func NewService(pool *pgxpool.Pool, inserter *jobs.Inserter, hub *realtime.Hub, cfg config.Config, log *slog.Logger) *Service {
	base := strings.TrimRight(cfg.PublicBaseURL, "/")
	if base == "" {
		base = "http://localhost:8088"
	}
	return &Service{
		pool: pool, q: sqlc.New(pool), jobs: inserter, hub: hub, cfg: cfg,
		files: filestore.Store{Dir: cfg.UploadDir}, log: log,
		http:   &http.Client{Timeout: 2 * time.Second},
		mcpURL: base + "/mcp/admin",
		inviteCodeSet: func() bool {
			return strings.TrimSpace(os.Getenv("REGISTRATION_INVITE_CODE")) != ""
		},
	}
}

// inTx runs fn in one transaction; deferred constraint errors raised at commit are mapped too.
func (s *Service) inTx(ctx context.Context, fn func(q *sqlc.Queries, tx pgx.Tx) error) error {
	return mapDBError(pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		return fn(s.q.WithTx(tx), tx)
	}))
}

// page normalises page / pageSize query parameters (defaults 1 and 20, size capped at 100).
type page struct {
	Page, Size int
}

func newPage(p, size *int) page {
	out := page{Page: 1, Size: 20}
	if p != nil && *p > 0 {
		out.Page = *p
	}
	if size != nil && *size > 0 {
		out.Size = min(*size, 100)
	}
	return out
}

func (p page) limit() int32  { return int32(p.Size) }
func (p page) offset() int32 { return int32(min((p.Page-1)*p.Size, 1<<30)) }

func limitOf(limit *int) int {
	if limit == nil || *limit <= 0 {
		return 20
	}
	return min(*limit, 100)
}

// text maps a missing or blank optional filter to NULL.
func text(s *string) pgtype.Text {
	if s == nil || strings.TrimSpace(*s) == "" {
		return pgtype.Text{}
	}
	return pgtype.Text{String: strings.TrimSpace(*s), Valid: true}
}

func enumText[T ~string](v *T) pgtype.Text {
	if v == nil || *v == "" {
		return pgtype.Text{}
	}
	return pgtype.Text{String: string(*v), Valid: true}
}

func boolArg(v *bool) pgtype.Bool {
	if v == nil {
		return pgtype.Bool{}
	}
	return pgtype.Bool{Bool: *v, Valid: true}
}

func uuidArg(id *uuid.UUID) pgtype.UUID {
	if id == nil {
		return pgtype.UUID{}
	}
	return pgtype.UUID{Bytes: *id, Valid: true}
}

func strPtr(t pgtype.Text) *string {
	if !t.Valid {
		return nil
	}
	return &t.String
}

func nonEmpty(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func uuidPtr(id pgtype.UUID) *uuid.UUID {
	if !id.Valid {
		return nil
	}
	u := uuid.UUID(id.Bytes)
	return &u
}

func intPtr(v pgtype.Int4) *int {
	if !v.Valid {
		return nil
	}
	n := int(v.Int32)
	return &n
}

func descending[T ~string](order *T) bool {
	return order == nil || *order != "asc"
}

func sortKey[T ~string](sort *T, fallback string) string {
	if sort == nil || *sort == "" {
		return fallback
	}
	return string(*sort)
}
