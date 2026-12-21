package main

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func TestCLI(t *testing.T) {
	pool := dbtest.New(t)
	t.Setenv("DATABASE_URL", pool.Config().ConnString())
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	q := sqlc.New(pool)
	email := "u" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
	userID := dbtest.User(t, q, email)

	cli := func(args ...string) (string, error) {
		var out bytes.Buffer
		err := run(ctx, args, &out)
		return out.String(), err
	}

	if _, err := cli("promote", "--email", email, "--role", "owner"); err == nil {
		t.Fatal("bad role accepted")
	}
	if _, err := cli("promote"); !errors.Is(err, errUsage) {
		t.Fatalf("missing email: %v", err)
	}
	if _, err := cli("promote", "--email", "x"+email, "--role", "admin"); err == nil {
		t.Fatal("unknown account accepted")
	}
	if out, err := cli("promote", "--email", strings.ToUpper(email), "--role", "super_admin"); err != nil || !strings.Contains(out, "super_admin") {
		t.Fatalf("promote: %q %v", out, err)
	}
	if out, err := cli("list"); err != nil || !strings.Contains(out, email) || !strings.Contains(out, "super_admin") {
		t.Fatalf("list: %q %v", out, err)
	}
	// The last active super admin cannot be demoted.
	if _, err := cli("demote", "--email", email); err == nil || !strings.Contains(err.Error(), "last active super_admin") {
		t.Fatalf("demote last: %v", err)
	}
	if _, err := cli("unsuspend", "--email", email); err == nil || !strings.Contains(err.Error(), "not suspended") {
		t.Fatalf("unsuspend active: %v", err)
	}

	other := "u" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
	otherID := dbtest.User(t, q, other)
	if _, err := pool.Exec(ctx, `UPDATE users SET suspended_at = now(), suspended_reason = 'spam' WHERE id = $1`, otherID); err != nil {
		t.Fatal(err)
	}
	if _, err := cli("unsuspend", "--email", other); err != nil {
		t.Fatal(err)
	}
	if _, err := cli("promote", "--email", other, "--role", "super_admin"); err != nil {
		t.Fatal(err)
	}
	if _, err := cli("demote", "--email", email); err != nil {
		t.Fatalf("demote with another super admin: %v", err)
	}

	var actions []string
	rows, err := pool.Query(ctx, `SELECT action FROM admin_audit_logs WHERE actor_label = 'cli' AND target_id = ANY($1) ORDER BY created_at, id`,
		[]string{userID.String(), otherID.String()})
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var a string
		if err := rows.Scan(&a); err != nil {
			t.Fatal(err)
		}
		actions = append(actions, a)
	}
	want := "user.role_change,user.unsuspend,user.role_change,user.role_change"
	if got := strings.Join(actions, ","); got != want {
		t.Fatalf("audit actions = %s, want %s", got, want)
	}
}
