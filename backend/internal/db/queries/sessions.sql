-- name: CreateSession :exec
-- ip and user_agent are optional: an empty string stores NULL.
INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent, last_seen_at)
VALUES ($1, $2, $3, NULLIF(sqlc.arg(ip)::text, '')::inet, NULLIF(sqlc.arg(user_agent)::text, ''), now());

-- name: GetSessionUser :one
-- Suspended accounts have no valid sessions.
SELECT u.id, u.email, u.name, u.created_at, u.onboarded_at, u.avatar_key, u.role,
       s.id AS session_id, s.last_seen_at
FROM sessions s
JOIN users u ON u.id = s.user_id
WHERE s.token_hash = $1 AND s.expires_at > now() AND u.suspended_at IS NULL;

-- name: TouchSessionLastSeen :exec
-- Writes at most once every 5 minutes per session.
UPDATE sessions SET last_seen_at = now()
WHERE token_hash = $1 AND (last_seen_at IS NULL OR last_seen_at < now() - interval '5 minutes');

-- name: DeleteSession :exec
DELETE FROM sessions WHERE token_hash = $1;

-- name: DeleteExpiredSessions :exec
DELETE FROM sessions WHERE expires_at <= now();
