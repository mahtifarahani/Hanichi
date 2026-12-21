// Command admin manages staff roles from a shell, for the first super admin and for recovery.
//
//	admin promote --email <email> --role <moderator|admin|super_admin>
//	admin demote --email <email>
//	admin unsuspend --email <email>
//	admin list
//
// It reads DATABASE_URL, changes one account per call inside a transaction, and records the change
// in the admin audit log with actor "cli". In Docker: docker compose exec backend /app/admin list
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/mahtifarahani/hanichi/backend/internal/db"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

const usage = `usage:
  admin promote --email <email> --role <moderator|admin|super_admin>
  admin demote --email <email>
  admin unsuspend --email <email>
  admin list

Reads DATABASE_URL. Every change is written to the admin audit log as actor "cli".
`

var errUsage = errors.New("invalid usage")

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := run(ctx, os.Args[1:], os.Stdout); err != nil {
		if errors.Is(err, errUsage) {
			fmt.Fprint(os.Stderr, usage)
			os.Exit(2)
		}
		fmt.Fprintln(os.Stderr, "admin:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, args []string, out io.Writer) error {
	if len(args) == 0 {
		return errUsage
	}
	cmd, rest := args[0], args[1:]
	switch cmd {
	case "promote", "demote", "unsuspend", "list":
	case "-h", "--help", "help":
		fmt.Fprint(out, usage)
		return nil
	default:
		return errUsage
	}

	fs := flag.NewFlagSet(cmd, flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	email := fs.String("email", "", "account email")
	role := fs.String("role", "", "moderator, admin or super_admin")
	if err := fs.Parse(rest); err != nil || fs.NArg() > 0 {
		return errUsage
	}
	*email = strings.ToLower(strings.TrimSpace(*email))
	if cmd != "list" && *email == "" {
		return errUsage
	}
	if cmd == "promote" {
		switch *role {
		case "moderator", "admin", "super_admin":
		default:
			return fmt.Errorf("--role must be moderator, admin or super_admin")
		}
	}

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return errors.New("DATABASE_URL is required")
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	pool, err := db.Open(ctx, dsn)
	if err != nil {
		return err
	}
	defer pool.Close()

	switch cmd {
	case "list":
		return list(ctx, sqlc.New(pool), out)
	case "promote":
		return setRole(ctx, pool, *email, *role, out)
	case "demote":
		return setRole(ctx, pool, *email, "user", out)
	default:
		return unsuspend(ctx, pool, *email, out)
	}
}

func list(ctx context.Context, q *sqlc.Queries, out io.Writer) error {
	rows, err := q.ListStaffUsers(ctx)
	if err != nil {
		return err
	}
	if len(rows) == 0 {
		fmt.Fprintln(out, "no staff accounts")
		return nil
	}
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	fmt.Fprintln(tw, "EMAIL\tNAME\tROLE\tSTATUS\tLAST LOGIN")
	for _, r := range rows {
		status := "active"
		if r.SuspendedAt != nil {
			status = "suspended"
		}
		fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%s\n", r.Email, r.Name, r.Role, status, formatTime(r.LastLoginAt))
	}
	return tw.Flush()
}

func setRole(ctx context.Context, pool *pgxpool.Pool, email, role string, out io.Writer) error {
	var changed bool
	err := inTx(ctx, pool, func(q *sqlc.Queries) error {
		row, err := q.SetUserRoleByEmail(ctx, sqlc.SetUserRoleByEmailParams{Email: email, Role: role})
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("no account with email %s", email)
		}
		if err != nil {
			return err
		}
		if row.PreviousRole == row.Role {
			fmt.Fprintf(out, "%s is already %s\n", row.Email, row.Role)
			return nil
		}
		changed = true
		return audit(ctx, q, "user.role_change", row.ID, map[string]string{"from": row.PreviousRole, "to": row.Role})
	})
	if err != nil {
		return err
	}
	if changed {
		fmt.Fprintf(out, "%s is now %s\n", email, role)
	}
	return nil
}

func unsuspend(ctx context.Context, pool *pgxpool.Pool, email string, out io.Writer) error {
	err := inTx(ctx, pool, func(q *sqlc.Queries) error {
		row, err := q.UnsuspendUserByEmail(ctx, email)
		if errors.Is(err, pgx.ErrNoRows) {
			if _, err := q.GetUserAccountByEmail(ctx, email); errors.Is(err, pgx.ErrNoRows) {
				return fmt.Errorf("no account with email %s", email)
			} else if err != nil {
				return err
			}
			return fmt.Errorf("%s is not suspended", email)
		}
		if err != nil {
			return err
		}
		return audit(ctx, q, "user.unsuspend", row.ID, map[string]string{"previousReason": row.PreviousReason})
	})
	if err != nil {
		return err
	}
	fmt.Fprintf(out, "%s is no longer suspended\n", email)
	return nil
}

func audit(ctx context.Context, q *sqlc.Queries, action string, userID uuid.UUID, details map[string]string) error {
	raw, err := json.Marshal(details)
	if err != nil {
		return err
	}
	_, err = q.AdminInsertAuditLog(ctx, sqlc.AdminInsertAuditLogParams{
		ActorLabel: "cli",
		Action:     action,
		TargetType: "user",
		TargetID:   pgtype.Text{String: userID.String(), Valid: true},
		Details:    raw,
	})
	return err
}

// inTx runs fn in a transaction. The last-super-admin rule is a deferred trigger, so its
// violation surfaces at commit.
func inTx(ctx context.Context, pool *pgxpool.Pool, fn func(*sqlc.Queries) error) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(context.WithoutCancel(ctx)) }()
	if err := fn(sqlc.New(tx)); err != nil {
		return friendly(err)
	}
	return friendly(tx.Commit(ctx))
}

func friendly(err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == "23514" && pgErr.Message == "last_super_admin":
			return errors.New("refused: this is the last active super_admin; promote another account first")
		case pgErr.Code == "42703" || pgErr.Code == "42P01":
			return fmt.Errorf("database schema is not up to date; start the server once to migrate it (%s)", pgErr.Message)
		}
	}
	return err
}

func formatTime(t *time.Time) string {
	if t == nil {
		return "-"
	}
	return t.UTC().Format("2006-01-02 15:04 UTC")
}
