-- Admin panel MCP tokens (hca_...). Queries never select secret_hash except to match it.

-- name: ListAdminMCPTokensByUser :many
SELECT t.id, t.user_id, u.name AS user_name, u.email::text AS user_email, t.name, t.prefix, t.scopes,
       t.created_at, t.last_used_at
FROM admin_mcp_tokens t
JOIN users u ON u.id = t.user_id
WHERE t.user_id = $1
ORDER BY t.created_at DESC, t.id;

-- name: ListAllAdminMCPTokens :many
SELECT t.id, t.user_id, u.name AS user_name, u.email::text AS user_email, t.name, t.prefix, t.scopes,
       t.created_at, t.last_used_at
FROM admin_mcp_tokens t
JOIN users u ON u.id = t.user_id
ORDER BY t.created_at DESC, t.id
LIMIT 500;

-- name: CountAdminMCPTokensByUser :one
SELECT count(*)::bigint FROM admin_mcp_tokens WHERE user_id = $1;

-- name: InsertAdminMCPToken :one
INSERT INTO admin_mcp_tokens (user_id, name, prefix, secret_hash, scopes)
VALUES (sqlc.arg(user_id), sqlc.arg(name), sqlc.arg(prefix), sqlc.arg(secret_hash), sqlc.arg(scopes))
RETURNING id, created_at;

-- name: DeleteAdminMCPToken :one
DELETE FROM admin_mcp_tokens WHERE id = $1 RETURNING user_id, name, prefix;

-- name: DeleteAdminMCPTokenByUser :one
DELETE FROM admin_mcp_tokens WHERE id = $1 AND user_id = $2 RETURNING user_id, name, prefix;

-- name: DeleteAdminMCPTokensOfUser :execrows
DELETE FROM admin_mcp_tokens WHERE user_id = $1;

-- name: FindAdminMCPToken :one
-- Only tokens of active staff work: a demoted or suspended owner loses access immediately.
SELECT t.id, t.user_id, t.name, t.scopes, u.role, u.email::text AS email
FROM admin_mcp_tokens t
JOIN users u ON u.id = t.user_id
WHERE t.secret_hash = $1 AND u.role <> 'user' AND u.suspended_at IS NULL;

-- name: TouchAdminMCPToken :execrows
UPDATE admin_mcp_tokens
SET last_used_at = now(), rate_minute = date_trunc('minute', now()),
    rate_count = CASE WHEN rate_minute = date_trunc('minute', now()) THEN rate_count + 1 ELSE 1 END
WHERE id = $1 AND (rate_minute IS DISTINCT FROM date_trunc('minute', now()) OR rate_count < 120);
