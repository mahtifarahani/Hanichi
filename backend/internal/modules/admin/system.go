package admin

import (
	"context"
	"errors"
	"io/fs"
	"net/http"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

// workerStaleAfter: River clients that work a queue refresh its updated_at every few seconds.
const workerStaleAfter = 5 * time.Minute

func (s *Service) SystemHealth(ctx context.Context, a Actor) (api.AdminSystemHealth, error) {
	out := api.AdminSystemHealth{Worker: api.AdminSystemWorker{Queues: []api.AdminSystemWorkerQueue{}}}
	if err := a.require(PermSystemRead); err != nil {
		return out, err
	}
	start := time.Now()
	if err := s.pool.Ping(ctx); err == nil {
		out.Database.Ok = true
		out.Database.LatencyMs = float64(time.Since(start).Microseconds()) / 1000
	}
	if err := s.pool.QueryRow(ctx, `SELECT pg_database_size(current_database())`).Scan(&out.Database.SizeBytes); err != nil {
		out.Database.Ok = false
	}
	if err := s.pool.QueryRow(ctx, `SELECT COALESCE(max(version_id), 0) FROM goose_db_version WHERE is_applied`).
		Scan(&out.Database.MigrationVersion); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		s.log.WarnContext(ctx, "admin: migration version", "err", err)
	}

	queues, err := s.ListQueues(ctx, a)
	if err == nil {
		for _, q := range queues.Items {
			fresh := time.Since(q.UpdatedAt) < workerStaleAfter
			out.Worker.Healthy = out.Worker.Healthy || fresh
			out.Worker.Queues = append(out.Worker.Queues, api.AdminSystemWorkerQueue{Name: q.Name, Paused: q.PausedAt != nil, UpdatedAt: q.UpdatedAt})
		}
	}

	out.Tts = s.ttsHealth(ctx)

	out.Storage.UploadDir = s.cfg.UploadDir
	out.Storage.UsedBytes = s.uploadDirSize()
	var st syscall.Statfs_t
	if dir, err := filepath.Abs(s.cfg.UploadDir); err == nil && syscall.Statfs(dir, &st) == nil {
		out.Storage.FreeBytes = int64(st.Bavail) * int64(st.Bsize)
	}

	if s.hub != nil {
		out.Realtime.WsConnections = s.hub.ConnectionCount()
	}

	mode := api.AdminSystemSettingsRegistrationModeOpen
	if s.inviteCodeSet() {
		mode = api.AdminSystemSettingsRegistrationModeInvite
	}
	out.Settings = api.AdminSystemSettings{RegistrationMode: mode, InviteCodeSet: s.inviteCodeSet(),
		CookieSecure: s.cfg.CookieSecure, SessionTtlSeconds: int64(s.cfg.SessionTTL.Seconds()),
		PublicBaseUrl: s.cfg.PublicBaseURL, IngestMaxPages: s.cfg.IngestMaxPages, IngestWorkers: s.cfg.IngestWorkers,
		LearnerJobTimeoutMinutes: int(s.cfg.LearnerJobTimeout.Minutes())}
	return out, nil
}

// ttsHealth calls GET {TTS_URL}/voices with a short timeout. Errors are summarised, never echoed.
func (s *Service) ttsHealth(ctx context.Context) api.AdminSystemTts {
	base := strings.TrimRight(s.cfg.TTSURL, "/")
	if base == "" {
		return api.AdminSystemTts{}
	}
	out := api.AdminSystemTts{Configured: true}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	fail := func(msg string) api.AdminSystemTts {
		out.Error = &msg
		return out
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"/voices", nil)
	if err != nil {
		return fail("نشانی سرویس صوت معتبر نیست.")
	}
	res, err := s.http.Do(req)
	if err != nil {
		return fail("سرویس صوت در دسترس نیست.")
	}
	_ = res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fail("سرویس صوت پاسخ نامعتبر داد.")
	}
	out.Ok = true
	return out
}

const dirSizeCacheTTL = time.Minute

func (s *Service) uploadDirSize() int64 {
	s.dirSizeMu.Lock()
	if !s.dirSizeCachedAt.IsZero() && time.Since(s.dirSizeCachedAt) < dirSizeCacheTTL {
		n := s.dirSizeBytes
		s.dirSizeMu.Unlock()
		return n
	}
	s.dirSizeMu.Unlock()

	n := dirSize(s.cfg.UploadDir)
	s.dirSizeMu.Lock()
	s.dirSizeBytes = n
	s.dirSizeCachedAt = time.Now()
	s.dirSizeMu.Unlock()
	return n
}

// dirSize sums regular file sizes under dir; unreadable entries are skipped.
func dirSize(dir string) int64 {
	if dir == "" {
		return 0
	}
	var total int64
	_ = filepath.WalkDir(dir, func(_ string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.Type().IsRegular() {
			if info, err := d.Info(); err == nil {
				total += info.Size()
			}
		}
		return nil
	})
	return total
}
