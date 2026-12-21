-- name: CreateUser :one
INSERT INTO users (email, name, password_hash)
VALUES ($1, $2, $3)
RETURNING id, email, name, created_at, onboarded_at, role;

-- name: GetUserByEmail :one
SELECT id, email, name, password_hash, created_at, onboarded_at, avatar_key,
       role, suspended_at, suspended_reason
FROM users
WHERE email = $1;

-- name: GetUserByID :one
SELECT id, email, name, created_at, onboarded_at
FROM users
WHERE id = $1;

-- name: UpdateUserLastLogin :exec
UPDATE users SET last_login_at = now() WHERE id = $1;

-- name: CountActiveSuperAdmins :one
SELECT count(*) FROM users WHERE role = 'super_admin' AND suspended_at IS NULL;

-- name: BootstrapSuperAdmin :one
-- Promotes an existing, not suspended account. No row when the id is unknown or suspended.
UPDATE users SET role = 'super_admin'
WHERE id = $1 AND suspended_at IS NULL
RETURNING id, email, role;

-- name: GetUserAccountByEmail :one
-- Account state for operator tools; never the password hash.
SELECT id, email, name, role, suspended_at, suspended_reason, last_login_at, created_at
FROM users
WHERE email = $1;

-- name: SetUserRoleByEmail :one
WITH target AS (
    SELECT id, role FROM users WHERE users.email = sqlc.arg(email)::citext FOR UPDATE
)
UPDATE users u SET role = sqlc.arg(role)
FROM target
WHERE u.id = target.id
RETURNING u.id, u.email, target.role::text AS previous_role, u.role;

-- name: UnsuspendUserByEmail :one
WITH target AS (
    SELECT id, suspended_reason FROM users WHERE users.email = sqlc.arg(email)::citext AND users.suspended_at IS NOT NULL FOR UPDATE
)
UPDATE users u SET suspended_at = NULL, suspended_reason = NULL, suspended_by = NULL
FROM target
WHERE u.id = target.id
RETURNING u.id, u.email, target.suspended_reason::text AS previous_reason;

-- name: ListStaffUsers :many
SELECT id, email, name, role, suspended_at, last_login_at, created_at
FROM users
WHERE role <> 'user'
ORDER BY CASE role WHEN 'super_admin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, email;
