package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

// superAdminLock is the advisory lock key text shared with the users_retain_super_admin trigger.
const superAdminLock = "hanichi.super_admins"

// BootstrapSuperAdmin promotes userID to super_admin when the platform has no active super admin
// (ADMIN_BOOTSTRAP_USER_ID). Once one exists it only logs a warning, so the setting can stay in
// place without letting anyone regain power through it. An unknown or suspended id is also only
// logged: a typo must not keep the server from starting.
func BootstrapSuperAdmin(ctx context.Context, pool *pgxpool.Pool, userID uuid.UUID) error {
	log := slog.Default()
	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("admin bootstrap: %w", err)
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(ctx)) }()
	// Serialise with other server replicas starting at the same time.
	if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(hashtext($1))", superAdminLock); err != nil {
		return fmt.Errorf("admin bootstrap: lock: %w", err)
	}
	q := sqlc.New(tx)
	n, err := q.CountActiveSuperAdmins(ctx)
	if err != nil {
		return fmt.Errorf("admin bootstrap: %w", err)
	}
	if n > 0 {
		log.Warn("admin bootstrap skipped: a super admin already exists; ADMIN_BOOTSTRAP_USER_ID can be removed")
		return nil
	}
	row, err := q.BootstrapSuperAdmin(ctx, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		log.Warn("admin bootstrap skipped: ADMIN_BOOTSTRAP_USER_ID does not name an existing, active account")
		return nil
	}
	if err != nil {
		return fmt.Errorf("admin bootstrap: %w", err)
	}
	details, err := json.Marshal(map[string]string{"role": RoleSuperAdmin, "source": "ADMIN_BOOTSTRAP_USER_ID"})
	if err != nil {
		return err
	}
	if _, err := q.AdminInsertAuditLog(ctx, sqlc.AdminInsertAuditLogParams{
		ActorLabel: "bootstrap",
		Action:     "user.role_change",
		TargetType: "user",
		TargetID:   pgtype.Text{String: row.ID.String(), Valid: true},
		Details:    details,
	}); err != nil {
		return fmt.Errorf("admin bootstrap: audit: %w", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("admin bootstrap: %w", err)
	}
	log.Info("admin bootstrap: promoted account to super_admin", "user_id", row.ID)
	return nil
}
