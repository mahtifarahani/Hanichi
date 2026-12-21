-- Admin panel queries. Every query lists its columns explicitly and never selects secrets
-- (password_hash, token_hash, api_key_ciphertext, secret_hash) or private AI payloads
-- (system_prompt, user_content). Search text goes through admin_search_pattern().
-- Paged lists take limit/offset; their totals come from the matching Count query.
-- Empty strings stand for "none" where a LEFT JOIN or NULL would otherwise break scanning (ip, owner_*).

-- ============================================================== overview

-- name: AdminOverviewUsers :one
WITH activity AS (
    SELECT u.id, u.created_at, u.role, u.suspended_at,
           GREATEST(u.last_login_at, (SELECT max(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id)) AS last_active
    FROM users u
)
SELECT count(*)::bigint AS total,
       count(*) FILTER (WHERE created_at >= now() - interval '7 days')::bigint AS new_7d,
       count(*) FILTER (WHERE created_at >= now() - interval '30 days')::bigint AS new_30d,
       count(*) FILTER (WHERE suspended_at IS NOT NULL)::bigint AS suspended,
       count(*) FILTER (WHERE role <> 'user')::bigint AS staff,
       count(*) FILTER (WHERE last_active >= now() - interval '1 day')::bigint AS dau,
       count(*) FILTER (WHERE last_active >= now() - interval '7 days')::bigint AS wau,
       count(*) FILTER (WHERE last_active >= now() - interval '30 days')::bigint AS mau
FROM activity;

-- name: AdminOverviewProjects :one
SELECT (SELECT count(*) FROM projects)::bigint AS total,
       (SELECT count(*) FROM projects WHERE status = 'active')::bigint AS active,
       (SELECT count(*) FROM projects WHERE status = 'planned')::bigint AS planned,
       (SELECT count(*) FROM projects WHERE status = 'queued')::bigint AS queued,
       (SELECT count(*) FROM projects WHERE status = 'archived')::bigint AS archived,
       (SELECT count(*) FROM sources WHERE status = 'failed')::bigint AS failed_sources,
       (SELECT count(*) FROM plan_tasks WHERE kind = 'lesson' AND lesson_status = 'failed')::bigint AS failed_lessons,
       (SELECT count(*) FROM plans WHERE status = 'failed')::bigint AS failed_plans;

-- name: AdminOverviewGroups :one
SELECT (SELECT count(*) FROM teams)::bigint AS total,
       (SELECT count(*) FROM teams WHERE access = 'public')::bigint AS public,
       (SELECT count(*) FROM team_join_requests WHERE status = 'pending')::bigint AS pending_join_requests;

-- name: AdminAIUsageForDay :many
-- AI usage per tier on one UTC day (ai_usage.day is the UTC date).
SELECT tier, COALESCE(sum(requests), 0)::bigint AS requests,
       COALESCE(sum(tokens_in), 0)::bigint AS tokens_in,
       COALESCE(sum(tokens_out), 0)::bigint AS tokens_out
FROM ai_usage
WHERE day = sqlc.arg(day)::date
GROUP BY tier
ORDER BY tier;

-- name: AdminCountOpenAgentJobs :one
SELECT count(*)::bigint FROM agent_jobs WHERE status IN ('pending', 'claimed');

-- name: AdminSumMediaBytes :one
SELECT COALESCE(sum(byte_size), 0)::bigint FROM lesson_media;

-- ============================================================== timeseries
-- Each returns one row per UTC day from today - (days - 1) through today, zero-filled.

-- name: AdminTimeseriesSignups :many
WITH days AS (
    SELECT generate_series((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1),
                           (now() AT TIME ZONE 'UTC')::date, interval '1 day')::date AS day
), counts AS (
    SELECT (created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS value
    FROM users
    WHERE created_at >= ((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1))::timestamp AT TIME ZONE 'UTC'
    GROUP BY 1
)
SELECT days.day, COALESCE(counts.value, 0)::bigint AS value
FROM days LEFT JOIN counts ON counts.day = days.day
ORDER BY days.day;

-- name: AdminTimeseriesProjectsCreated :many
WITH days AS (
    SELECT generate_series((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1),
                           (now() AT TIME ZONE 'UTC')::date, interval '1 day')::date AS day
), counts AS (
    SELECT (created_at AT TIME ZONE 'UTC')::date AS day, count(*) AS value
    FROM projects
    WHERE created_at >= ((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1))::timestamp AT TIME ZONE 'UTC'
    GROUP BY 1
)
SELECT days.day, COALESCE(counts.value, 0)::bigint AS value
FROM days LEFT JOIN counts ON counts.day = days.day
ORDER BY days.day;

-- name: AdminTimeseriesActiveUsers :many
-- Distinct learners with study activity per day (activity_days.local_date is the learner's local date).
WITH days AS (
    SELECT generate_series((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1),
                           (now() AT TIME ZONE 'UTC')::date, interval '1 day')::date AS day
), counts AS (
    SELECT local_date AS day, count(DISTINCT user_id) AS value
    FROM activity_days
    WHERE local_date >= (now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1)
    GROUP BY 1
)
SELECT days.day, COALESCE(counts.value, 0)::bigint AS value
FROM days LEFT JOIN counts ON counts.day = days.day
ORDER BY days.day;

-- name: AdminAIUsageDaily :many
-- Feeds both /admin/ai/usage and the ai_requests / ai_tokens timeseries.
WITH days AS (
    SELECT generate_series((now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1),
                           (now() AT TIME ZONE 'UTC')::date, interval '1 day')::date AS day
), usage AS (
    SELECT day,
           sum(requests) FILTER (WHERE tier = 'strong') AS strong_requests,
           sum(requests) FILTER (WHERE tier = 'medium') AS medium_requests,
           sum(requests) FILTER (WHERE tier = 'weak') AS weak_requests,
           sum(tokens_in) AS tokens_in,
           sum(tokens_out) AS tokens_out
    FROM ai_usage
    WHERE day >= (now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1)
    GROUP BY day
)
SELECT days.day,
       COALESCE(usage.strong_requests, 0)::bigint AS strong_requests,
       COALESCE(usage.medium_requests, 0)::bigint AS medium_requests,
       COALESCE(usage.weak_requests, 0)::bigint AS weak_requests,
       COALESCE(usage.tokens_in, 0)::bigint AS tokens_in,
       COALESCE(usage.tokens_out, 0)::bigint AS tokens_out
FROM days LEFT JOIN usage ON usage.day = days.day
ORDER BY days.day;

-- name: AdminAITopUsers :many
SELECT u.id AS user_id, u.name AS user_name, u.email AS user_email,
       sum(a.requests)::bigint AS requests,
       sum(a.tokens_in)::bigint AS tokens_in,
       sum(a.tokens_out)::bigint AS tokens_out
FROM ai_usage a
JOIN users u ON u.id = a.user_id
WHERE a.day >= (now() AT TIME ZONE 'UTC')::date - (sqlc.arg(days)::int - 1)
GROUP BY u.id, u.name, u.email
ORDER BY sum(a.tokens_in + a.tokens_out) DESC, sum(a.requests) DESC, u.id
LIMIT sqlc.arg(row_limit);

-- ============================================================== users

-- name: AdminListUsers :many
SELECT u.id, u.email, u.name, u.handle, u.avatar_key, u.role, u.suspended_at, u.suspended_reason,
       u.onboarded_at, u.last_login_at, u.created_at,
       (SELECT count(*) FROM projects p WHERE p.user_id = u.id)::bigint AS project_count,
       (SELECT count(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now())::bigint AS active_sessions
FROM users u
WHERE (sqlc.narg(q)::text IS NULL OR u.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.handle ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(role)::text IS NULL OR u.role = sqlc.narg(role)::text)
  AND (sqlc.narg(status)::text IS NULL
       OR (sqlc.narg(status)::text = 'active' AND u.suspended_at IS NULL)
       OR (sqlc.narg(status)::text = 'suspended' AND u.suspended_at IS NOT NULL))
  AND (sqlc.narg(onboarded)::bool IS NULL OR (u.onboarded_at IS NOT NULL) = sqlc.narg(onboarded)::bool)
  AND (sqlc.narg(created_from)::timestamptz IS NULL OR u.created_at >= sqlc.narg(created_from)::timestamptz)
  AND (sqlc.narg(created_to)::timestamptz IS NULL OR u.created_at < sqlc.narg(created_to)::timestamptz)
ORDER BY
    CASE WHEN sqlc.arg(sort)::text = 'name' AND NOT sqlc.arg(descending)::bool THEN u.name END ASC,
    CASE WHEN sqlc.arg(sort)::text = 'name' AND sqlc.arg(descending)::bool THEN u.name END DESC,
    CASE WHEN sqlc.arg(sort)::text = 'lastLoginAt' AND NOT sqlc.arg(descending)::bool THEN u.last_login_at END ASC NULLS LAST,
    CASE WHEN sqlc.arg(sort)::text = 'lastLoginAt' AND sqlc.arg(descending)::bool THEN u.last_login_at END DESC NULLS LAST,
    CASE WHEN sqlc.arg(sort)::text NOT IN ('name', 'lastLoginAt') AND NOT sqlc.arg(descending)::bool THEN u.created_at END ASC,
    CASE WHEN sqlc.arg(sort)::text NOT IN ('name', 'lastLoginAt') AND sqlc.arg(descending)::bool THEN u.created_at END DESC,
    u.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountUsers :one
SELECT count(*)::bigint
FROM users u
WHERE (sqlc.narg(q)::text IS NULL OR u.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.handle ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(role)::text IS NULL OR u.role = sqlc.narg(role)::text)
  AND (sqlc.narg(status)::text IS NULL
       OR (sqlc.narg(status)::text = 'active' AND u.suspended_at IS NULL)
       OR (sqlc.narg(status)::text = 'suspended' AND u.suspended_at IS NOT NULL))
  AND (sqlc.narg(onboarded)::bool IS NULL OR (u.onboarded_at IS NOT NULL) = sqlc.narg(onboarded)::bool)
  AND (sqlc.narg(created_from)::timestamptz IS NULL OR u.created_at >= sqlc.narg(created_from)::timestamptz)
  AND (sqlc.narg(created_to)::timestamptz IS NULL OR u.created_at < sqlc.narg(created_to)::timestamptz);

-- name: AdminGetUser :one
SELECT u.id, u.email, u.name, u.handle, u.avatar_key, u.role, u.suspended_at, u.suspended_reason,
       u.suspended_by, u.onboarded_at, u.last_login_at, u.created_at, u.bio, u.profile_shared,
       (SELECT count(*) FROM projects p WHERE p.user_id = u.id)::bigint AS project_count,
       (SELECT count(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now())::bigint AS active_sessions,
       (SELECT count(*) FROM team_members tm WHERE tm.user_id = u.id)::bigint AS group_count,
       (SELECT count(*) FROM cards c WHERE c.user_id = u.id)::bigint AS card_count,
       (SELECT count(*) FROM mcp_tokens t WHERE t.user_id = u.id)::bigint AS mcp_token_count,
       (SELECT COALESCE(sum(a.requests), 0) FROM ai_usage a
        WHERE a.user_id = u.id AND a.day >= (now() AT TIME ZONE 'UTC')::date - 29)::bigint AS ai_requests_30d,
       (SELECT COALESCE(sum(a.tokens_in + a.tokens_out), 0) FROM ai_usage a
        WHERE a.user_id = u.id AND a.day >= (now() AT TIME ZONE 'UTC')::date - 29)::bigint AS ai_tokens_30d
FROM users u
WHERE u.id = $1;

-- name: AdminListUserAISettings :many
SELECT tier, provider, model, base_url, api_key_hint, updated_at
FROM ai_settings
WHERE user_id = $1
ORDER BY CASE tier WHEN 'strong' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END;

-- name: AdminLockUser :one
-- Row lock for rank checks before changing a user's role, suspension or account.
SELECT id, email, name, role, suspended_at
FROM users
WHERE id = $1
FOR UPDATE;

-- name: AdminUpdateUserProfile :execrows
-- set_handle / set_bio distinguish "leave as is" from "clear" (a NULL bio stores '').
UPDATE users
SET name = COALESCE(sqlc.narg(name)::text, name),
    handle = CASE WHEN sqlc.arg(set_handle)::bool THEN sqlc.narg(handle)::text ELSE handle END,
    bio = CASE WHEN sqlc.arg(set_bio)::bool THEN COALESCE(sqlc.narg(bio)::text, '') ELSE bio END,
    profile_shared = COALESCE(sqlc.narg(profile_shared)::bool, profile_shared)
WHERE id = sqlc.arg(id);

-- name: AdminSetUserRole :execrows
UPDATE users SET role = sqlc.arg(role) WHERE id = sqlc.arg(id);

-- name: AdminSuspendUser :execrows
UPDATE users
SET suspended_at = now(), suspended_reason = sqlc.arg(reason)::text, suspended_by = sqlc.narg(suspended_by)
WHERE id = sqlc.arg(id) AND suspended_at IS NULL;

-- name: AdminUnsuspendUser :execrows
UPDATE users
SET suspended_at = NULL, suspended_reason = NULL, suspended_by = NULL
WHERE id = $1 AND suspended_at IS NOT NULL;

-- name: AdminListUserSessions :many
SELECT id, created_at, expires_at, last_seen_at, COALESCE(host(ip), '')::text AS ip, user_agent
FROM sessions
WHERE user_id = $1 AND expires_at > now()
ORDER BY COALESCE(last_seen_at, created_at) DESC, id;

-- name: AdminDeleteUserSession :execrows
DELETE FROM sessions WHERE id = $1 AND user_id = $2;

-- name: AdminDeleteUserSessions :execrows
DELETE FROM sessions WHERE user_id = $1;

-- name: AdminDeleteUserMCPTokens :execrows
DELETE FROM mcp_tokens WHERE user_id = $1;

-- name: AdminExpireUserAgentJobs :execrows
UPDATE agent_jobs SET status = 'expired'
WHERE user_id = $1 AND status IN ('pending', 'claimed');

-- name: AdminListUserUploadPaths :many
-- Files under UPLOAD_DIR owned by a user, to remove after the account is deleted.
SELECT s.file_path::text AS path FROM sources s WHERE s.user_id = sqlc.arg(user_id)::uuid AND s.file_path IS NOT NULL
UNION ALL
SELECT sp.audio_path::text FROM step_podcasts sp WHERE sp.user_id = sqlc.arg(user_id)::uuid AND sp.audio_path IS NOT NULL
UNION ALL
SELECT lm.storage_path::text FROM lesson_media lm WHERE lm.user_id = sqlc.arg(user_id)::uuid;

-- name: AdminDeleteUser :execrows
DELETE FROM users WHERE id = $1;

-- ============================================================== projects & sources

-- name: AdminListProjects :many
SELECT p.id, p.user_id, u.name AS user_name, u.email AS user_email, p.title, p.goal, p.status,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id)::bigint AS source_count,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id AND s.status = 'failed')::bigint AS failed_source_count,
       p.created_at, p.updated_at
FROM projects p
JOIN users u ON u.id = p.user_id
WHERE (sqlc.narg(q)::text IS NULL OR p.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR p.goal ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(status)::text IS NULL OR p.status = sqlc.narg(status)::text)
  AND (sqlc.narg(user_id)::uuid IS NULL OR p.user_id = sqlc.narg(user_id)::uuid)
  AND (sqlc.narg(has_failed_sources)::bool IS NULL
       OR EXISTS (SELECT 1 FROM sources s WHERE s.project_id = p.id AND s.status = 'failed') = sqlc.narg(has_failed_sources)::bool)
ORDER BY
    CASE WHEN sqlc.arg(sort)::text = 'title' AND NOT sqlc.arg(descending)::bool THEN p.title END ASC,
    CASE WHEN sqlc.arg(sort)::text = 'title' AND sqlc.arg(descending)::bool THEN p.title END DESC,
    CASE WHEN sqlc.arg(sort)::text <> 'title' AND NOT sqlc.arg(descending)::bool THEN p.created_at END ASC,
    CASE WHEN sqlc.arg(sort)::text <> 'title' AND sqlc.arg(descending)::bool THEN p.created_at END DESC,
    p.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountProjects :one
SELECT count(*)::bigint
FROM projects p
JOIN users u ON u.id = p.user_id
WHERE (sqlc.narg(q)::text IS NULL OR p.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR p.goal ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(status)::text IS NULL OR p.status = sqlc.narg(status)::text)
  AND (sqlc.narg(user_id)::uuid IS NULL OR p.user_id = sqlc.narg(user_id)::uuid)
  AND (sqlc.narg(has_failed_sources)::bool IS NULL
       OR EXISTS (SELECT 1 FROM sources s WHERE s.project_id = p.id AND s.status = 'failed') = sqlc.narg(has_failed_sources)::bool);

-- name: AdminListUserProjects :many
SELECT p.id, p.user_id, u.name AS user_name, u.email AS user_email, p.title, p.goal, p.status,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id)::bigint AS source_count,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id AND s.status = 'failed')::bigint AS failed_source_count,
       p.created_at, p.updated_at
FROM projects p
JOIN users u ON u.id = p.user_id
WHERE p.user_id = $1
ORDER BY p.created_at DESC, p.id
LIMIT 500;

-- name: AdminGetProject :one
SELECT p.id, p.user_id, u.name AS user_name, u.email AS user_email, p.title, p.goal, p.status,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id)::bigint AS source_count,
       (SELECT count(*) FROM sources s WHERE s.project_id = p.id AND s.status = 'failed')::bigint AS failed_source_count,
       p.created_at, p.updated_at,
       p.daily_minutes, p.study_days_per_week, p.target_date,
       a.status AS assessment_status, pl.status AS plan_status,
       (SELECT count(*) FROM documents d WHERE d.project_id = p.id)::bigint AS document_count,
       (SELECT count(*) FROM plan_tasks t WHERE t.plan_id = pl.id)::bigint AS task_count,
       (SELECT count(*) FROM plan_tasks t WHERE t.plan_id = pl.id AND t.kind = 'lesson' AND t.lesson_status = 'ready')::bigint AS ready_lesson_count,
       (SELECT count(*) FROM plan_tasks t WHERE t.plan_id = pl.id AND t.kind = 'lesson' AND t.lesson_status = 'failed')::bigint AS failed_lesson_count
FROM projects p
JOIN users u ON u.id = p.user_id
LEFT JOIN assessments a ON a.project_id = p.id
LEFT JOIN plans pl ON pl.project_id = p.id
WHERE p.id = $1;

-- name: AdminGetProjectOwner :one
SELECT user_id FROM projects WHERE id = $1;

-- name: AdminListProjectUploadPaths :many
SELECT file_path::text AS path FROM sources WHERE project_id = $1 AND file_path IS NOT NULL;

-- name: AdminDeleteProject :execrows
DELETE FROM projects WHERE id = $1;

-- name: AdminListProjectSources :many
SELECT s.id, s.project_id, p.title AS project_title, s.user_id, u.email AS user_email, s.kind, s.role,
       s.title, s.url, s.status, s.progress, s.error, s.created_at, s.updated_at
FROM sources s
JOIN projects p ON p.id = s.project_id
JOIN users u ON u.id = s.user_id
WHERE s.project_id = $1
ORDER BY s.created_at, s.id;

-- name: AdminListSources :many
SELECT s.id, s.project_id, p.title AS project_title, s.user_id, u.email AS user_email, s.kind, s.role,
       s.title, s.url, s.status, s.progress, s.error, s.created_at, s.updated_at
FROM sources s
JOIN projects p ON p.id = s.project_id
JOIN users u ON u.id = s.user_id
WHERE (sqlc.narg(q)::text IS NULL OR s.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR s.url ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR p.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(status)::text IS NULL OR s.status = sqlc.narg(status)::text)
  AND (sqlc.narg(kind)::text IS NULL OR s.kind = sqlc.narg(kind)::text)
ORDER BY s.updated_at DESC, s.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountSources :one
SELECT count(*)::bigint
FROM sources s
JOIN projects p ON p.id = s.project_id
JOIN users u ON u.id = s.user_id
WHERE (sqlc.narg(q)::text IS NULL OR s.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR s.url ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR p.title ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(status)::text IS NULL OR s.status = sqlc.narg(status)::text)
  AND (sqlc.narg(kind)::text IS NULL OR s.kind = sqlc.narg(kind)::text);

-- name: AdminGetSource :one
SELECT s.id, s.project_id, p.title AS project_title, s.user_id, u.email AS user_email, s.kind, s.role,
       s.title, s.url, s.status, s.progress, s.error, s.created_at, s.updated_at
FROM sources s
JOIN projects p ON p.id = s.project_id
JOIN users u ON u.id = s.user_id
WHERE s.id = $1;

-- ============================================================== groups

-- name: AdminListGroups :many
WITH stats AS (
    SELECT t.id,
           (SELECT count(*) FROM team_members m WHERE m.team_id = t.id) AS member_count,
           (SELECT count(*) FROM team_projects tp WHERE tp.team_id = t.id) AS project_count,
           (SELECT count(*) FROM team_join_requests r WHERE r.team_id = t.id AND r.status = 'pending') AS pending_join_requests,
           (SELECT avg(stars) FROM team_ratings tr WHERE tr.team_id = t.id) AS avg_rating,
           (SELECT count(*) FROM team_ratings tr WHERE tr.team_id = t.id) AS rating_count
    FROM teams t
)
SELECT t.id, t.name, t.code, t.category, t.access, t.visibility,
       st.member_count::bigint AS member_count,
       st.project_count::bigint AS project_count,
       st.pending_join_requests::bigint AS pending_join_requests,
       COALESCE(st.avg_rating, 0)::float8 AS avg_rating,
       st.rating_count::bigint AS rating_count,
       COALESCE(owner.name, '')::text AS owner_name, COALESCE(owner.email::text, '')::text AS owner_email,
       t.created_at
FROM teams t
JOIN stats st ON st.id = t.id
LEFT JOIN LATERAL (
    SELECT u.name, u.email FROM team_members m JOIN users u ON u.id = m.user_id
    WHERE m.team_id = t.id AND m.role = 'owner'
    ORDER BY m.joined_at, m.user_id LIMIT 1
) owner ON true
WHERE (sqlc.narg(q)::text IS NULL OR t.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR t.code ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(category)::text IS NULL OR t.category = sqlc.narg(category)::text)
  AND (sqlc.narg(access)::text IS NULL OR t.access = sqlc.narg(access)::text)
ORDER BY
    CASE WHEN sqlc.arg(sort)::text = 'memberCount' AND NOT sqlc.arg(descending)::bool THEN st.member_count END ASC,
    CASE WHEN sqlc.arg(sort)::text = 'memberCount' AND sqlc.arg(descending)::bool THEN st.member_count END DESC,
    CASE WHEN sqlc.arg(sort)::text = 'rating' AND NOT sqlc.arg(descending)::bool THEN COALESCE(st.avg_rating, 0) END ASC,
    CASE WHEN sqlc.arg(sort)::text = 'rating' AND sqlc.arg(descending)::bool THEN COALESCE(st.avg_rating, 0) END DESC,
    CASE WHEN sqlc.arg(sort)::text NOT IN ('memberCount', 'rating') AND NOT sqlc.arg(descending)::bool THEN t.created_at END ASC,
    CASE WHEN sqlc.arg(sort)::text NOT IN ('memberCount', 'rating') AND sqlc.arg(descending)::bool THEN t.created_at END DESC,
    t.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountGroups :one
SELECT count(*)::bigint
FROM teams t
WHERE (sqlc.narg(q)::text IS NULL OR t.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR t.code ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(category)::text IS NULL OR t.category = sqlc.narg(category)::text)
  AND (sqlc.narg(access)::text IS NULL OR t.access = sqlc.narg(access)::text);

-- name: AdminGetGroup :one
SELECT t.id, t.name, t.code, t.category, t.access, t.visibility, t.description,
       (SELECT count(*) FROM team_members m WHERE m.team_id = t.id)::bigint AS member_count,
       (SELECT count(*) FROM team_projects tp WHERE tp.team_id = t.id)::bigint AS project_count,
       (SELECT count(*) FROM team_join_requests r WHERE r.team_id = t.id AND r.status = 'pending')::bigint AS pending_join_requests,
       COALESCE((SELECT avg(stars) FROM team_ratings tr WHERE tr.team_id = t.id), 0)::float8 AS avg_rating,
       (SELECT count(*) FROM team_ratings tr WHERE tr.team_id = t.id)::bigint AS rating_count,
       COALESCE(owner.name, '')::text AS owner_name, COALESCE(owner.email::text, '')::text AS owner_email,
       t.created_at
FROM teams t
LEFT JOIN LATERAL (
    SELECT u.name, u.email FROM team_members m JOIN users u ON u.id = m.user_id
    WHERE m.team_id = t.id AND m.role = 'owner'
    ORDER BY m.joined_at, m.user_id LIMIT 1
) owner ON true
WHERE t.id = $1;

-- name: AdminListGroupMembers :many
SELECT m.user_id, u.name, u.email, m.role, m.joined_at
FROM team_members m
JOIN users u ON u.id = m.user_id
WHERE m.team_id = $1
ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, m.joined_at, m.user_id;

-- name: AdminListGroupProjects :many
SELECT tp.id, p.title, tp.created_at
FROM team_projects tp
JOIN projects p ON p.id = tp.manager_project_id
WHERE tp.team_id = $1
ORDER BY tp.created_at DESC, tp.id;

-- name: AdminUpdateGroup :execrows
-- set_description distinguishes "leave as is" from "clear".
UPDATE teams
SET name = COALESCE(sqlc.narg(name)::text, name),
    description = CASE WHEN sqlc.arg(set_description)::bool THEN sqlc.narg(description)::text ELSE description END,
    category = COALESCE(sqlc.narg(category)::text, category),
    access = COALESCE(sqlc.narg(access)::text, access)
WHERE id = sqlc.arg(id);

-- name: AdminRegenerateGroupCode :one
-- May fail with a unique violation on a code collision; retry.
UPDATE teams SET code = generate_group_code() WHERE id = $1 RETURNING code;

-- name: AdminDeleteGroup :execrows
DELETE FROM teams WHERE id = $1;

-- name: AdminGetGroupMember :one
SELECT user_id, role FROM team_members WHERE team_id = $1 AND user_id = $2;

-- name: AdminDeleteGroupMember :execrows
-- The deferred team_retains_owner trigger raises last_owner (23514) for the last owner.
DELETE FROM team_members WHERE team_id = $1 AND user_id = $2;

-- name: AdminTransferGroupOwner :execrows
-- Makes new_owner_id the only owner; previous owners become managers. new_owner_id must be a member.
UPDATE team_members
SET role = CASE WHEN user_id = sqlc.arg(new_owner_id)::uuid THEN 'owner' ELSE 'manager' END
WHERE team_id = sqlc.arg(team_id)::uuid AND (role = 'owner' OR user_id = sqlc.arg(new_owner_id)::uuid);

-- name: AdminListGroupReviews :many
SELECT r.user_id, u.name AS user_name, u.email AS user_email, r.stars, r.comment, r.created_at, r.updated_at
FROM team_ratings r
JOIN users u ON u.id = r.user_id
WHERE r.team_id = $1
ORDER BY r.updated_at DESC, r.user_id;

-- name: AdminDeleteGroupReview :execrows
DELETE FROM team_ratings WHERE team_id = $1 AND user_id = $2;

-- ============================================================== comments

-- name: AdminListComments :many
SELECT c.id, c.author_id, u.name AS author_name, u.email AS author_email,
       c.team_id, t.name AS team_name, pl.project_id, p.title AS project_title, st.title AS step_title,
       c.kind, c.visibility, c.text AS body, c.resolved, c.deleted_at, c.created_at
FROM step_comments c
JOIN users u ON u.id = c.author_id
JOIN plan_steps st ON st.id = c.anchor_step_id
JOIN plans pl ON pl.id = st.plan_id
JOIN projects p ON p.id = pl.project_id
LEFT JOIN teams t ON t.id = c.team_id
WHERE (sqlc.narg(q)::text IS NULL OR c.text ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(kind)::text IS NULL OR c.kind = sqlc.narg(kind)::text)
  AND (sqlc.arg(include_deleted)::bool OR c.deleted_at IS NULL)
  AND (sqlc.narg(team_id)::uuid IS NULL OR c.team_id = sqlc.narg(team_id)::uuid)
ORDER BY c.created_at DESC, c.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountComments :one
SELECT count(*)::bigint
FROM step_comments c
JOIN users u ON u.id = c.author_id
WHERE (sqlc.narg(q)::text IS NULL OR c.text ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
  AND (sqlc.narg(kind)::text IS NULL OR c.kind = sqlc.narg(kind)::text)
  AND (sqlc.arg(include_deleted)::bool OR c.deleted_at IS NULL)
  AND (sqlc.narg(team_id)::uuid IS NULL OR c.team_id = sqlc.narg(team_id)::uuid);

-- name: AdminGetComment :one
SELECT c.id, c.author_id, u.name AS author_name, u.email AS author_email,
       c.team_id, t.name AS team_name, pl.project_id, p.title AS project_title, st.title AS step_title,
       c.kind, c.visibility, c.text AS body, c.resolved, c.deleted_at, c.created_at
FROM step_comments c
JOIN users u ON u.id = c.author_id
JOIN plan_steps st ON st.id = c.anchor_step_id
JOIN plans pl ON pl.id = st.plan_id
JOIN projects p ON p.id = pl.project_id
LEFT JOIN teams t ON t.id = c.team_id
WHERE c.id = $1;

-- name: AdminSoftDeleteComment :execrows
-- Same effect as an author deleting it: the comment and its replies are hidden.
UPDATE step_comments SET deleted_at = clock_timestamp()
WHERE (id = $1 OR parent_id = $1) AND deleted_at IS NULL;

-- name: AdminRestoreComment :execrows
UPDATE step_comments SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL;

-- ============================================================== MCP tokens & agent jobs

-- name: AdminListMCPTokens :many
SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email, t.name, t.prefix, t.scopes,
       t.created_at, t.last_used_at
FROM mcp_tokens t
JOIN users u ON u.id = t.user_id
WHERE (sqlc.narg(q)::text IS NULL OR t.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR t.prefix ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text))
ORDER BY t.created_at DESC, t.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountMCPTokens :one
SELECT count(*)::bigint
FROM mcp_tokens t
JOIN users u ON u.id = t.user_id
WHERE (sqlc.narg(q)::text IS NULL OR t.name ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR t.prefix ILIKE admin_search_pattern(sqlc.narg(q)::text)
       OR u.email::text ILIKE admin_search_pattern(sqlc.narg(q)::text));

-- name: AdminDeleteMCPToken :one
DELETE FROM mcp_tokens WHERE id = $1 RETURNING user_id, name, prefix;

-- name: AdminListAgentJobs :many
SELECT j.id, j.user_id, u.email AS user_email, j.project_id, j.tier, j.kind, j.title, j.status,
       j.created_at, j.claimed_at
FROM agent_jobs j
JOIN users u ON u.id = j.user_id
WHERE (sqlc.narg(status)::text IS NULL OR j.status = sqlc.narg(status)::text)
  AND (sqlc.narg(kind)::text IS NULL OR j.kind = sqlc.narg(kind)::text)
ORDER BY j.created_at DESC, j.id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountAgentJobs :one
SELECT count(*)::bigint
FROM agent_jobs j
WHERE (sqlc.narg(status)::text IS NULL OR j.status = sqlc.narg(status)::text)
  AND (sqlc.narg(kind)::text IS NULL OR j.kind = sqlc.narg(kind)::text);

-- name: AdminExpireAgentJob :one
UPDATE agent_jobs SET status = 'expired'
WHERE id = $1 AND status IN ('pending', 'claimed')
RETURNING user_id;

-- name: AdminAgentJobExists :one
SELECT EXISTS (SELECT 1 FROM agent_jobs WHERE id = $1);

-- ============================================================== announcements

-- name: AdminListAnnouncements :many
SELECT id, title, body, link, audience, target_role, target_team_id, recipient_count,
       created_by_label, created_at
FROM admin_announcements
ORDER BY created_at DESC, id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: AdminCountAnnouncements :one
SELECT count(*)::bigint FROM admin_announcements;

-- name: AdminInsertAnnouncement :one
INSERT INTO admin_announcements (title, body, link, audience, target_role, target_team_id,
                                 recipient_count, created_by, created_by_label)
VALUES (sqlc.arg(title), sqlc.arg(body), sqlc.narg(link), sqlc.arg(audience), sqlc.narg(target_role),
        sqlc.narg(target_team_id), sqlc.arg(recipient_count), sqlc.narg(created_by), sqlc.arg(created_by_label))
RETURNING id, title, body, link, audience, target_role, target_team_id, recipient_count,
          created_by_label, created_at;

-- name: AdminAnnouncementTargetUsers :many
-- Active (not suspended) recipients: everyone, one role, or the members of one group.
SELECT u.id
FROM users u
WHERE u.suspended_at IS NULL
  AND (sqlc.arg(audience)::text = 'all'
       OR (sqlc.arg(audience)::text = 'role' AND u.role = sqlc.narg(target_role)::text)
       OR (sqlc.arg(audience)::text = 'group' AND EXISTS (
            SELECT 1 FROM team_members m WHERE m.team_id = sqlc.narg(target_team_id)::uuid AND m.user_id = u.id)))
ORDER BY u.id;

-- name: AdminInsertAnnouncementNotifications :execrows
INSERT INTO notifications (user_id, kind, title, body, link, actor_id)
SELECT recipient, 'announcement', sqlc.arg(title), sqlc.narg(body), sqlc.narg(link), sqlc.narg(actor_id)
FROM unnest(sqlc.arg(user_ids)::uuid[]) AS recipient;

-- ============================================================== audit logs

-- name: AdminInsertAuditLog :one
INSERT INTO admin_audit_logs (actor_id, actor_label, action, target_type, target_id, details,
                              ip, user_agent, request_id)
VALUES (sqlc.narg(actor_id), sqlc.arg(actor_label), sqlc.arg(action), sqlc.arg(target_type),
        sqlc.narg(target_id), sqlc.arg(details)::jsonb,
        NULLIF(sqlc.arg(ip)::text, '')::inet, NULLIF(sqlc.arg(user_agent)::text, ''),
        NULLIF(sqlc.arg(request_id)::text, ''))
RETURNING id, created_at;

-- name: AdminListAuditLogs :many
-- Keyset pagination, newest first: pass the last row's (created_at, id) as the cursor.
SELECT id, actor_id, actor_label, action, target_type, target_id, details,
       COALESCE(host(ip), '')::text AS ip, user_agent, request_id, created_at
FROM admin_audit_logs
WHERE (sqlc.narg(action)::text IS NULL OR action = sqlc.narg(action)::text)
  AND (sqlc.narg(target_type)::text IS NULL OR target_type = sqlc.narg(target_type)::text)
  AND (sqlc.narg(actor_id)::uuid IS NULL OR actor_id = sqlc.narg(actor_id)::uuid)
  AND (sqlc.narg(from_time)::timestamptz IS NULL OR created_at >= sqlc.narg(from_time)::timestamptz)
  AND (sqlc.narg(to_time)::timestamptz IS NULL OR created_at < sqlc.narg(to_time)::timestamptz)
  AND (sqlc.narg(cursor_created_at)::timestamptz IS NULL
       OR (created_at, id) < (sqlc.narg(cursor_created_at)::timestamptz, sqlc.narg(cursor_id)::uuid))
ORDER BY created_at DESC, id DESC
LIMIT sqlc.arg(row_limit);

-- ============================================================== login throttling

-- name: GetLoginBlock :one
-- The latest block still in force among the given keys. No row when none of the keys is blocked.
SELECT blocked_until
FROM login_attempts
WHERE key = ANY(sqlc.arg(keys)::text[]) AND blocked_until > now()
ORDER BY blocked_until DESC
LIMIT 1;

-- name: RecordLoginFailure :one
-- Counts a failure within a fixed window; reaching max_attempts blocks the key for one window.
INSERT INTO login_attempts AS la (key, attempts, window_start, blocked_until)
VALUES (sqlc.arg(key), 1, now(),
        CASE WHEN sqlc.arg(max_attempts)::int <= 1 THEN now() + make_interval(secs => sqlc.arg(window_seconds)::int) END)
ON CONFLICT (key) DO UPDATE
SET attempts = CASE WHEN la.window_start <= now() - make_interval(secs => sqlc.arg(window_seconds)::int) THEN 1 ELSE la.attempts + 1 END,
    window_start = CASE WHEN la.window_start <= now() - make_interval(secs => sqlc.arg(window_seconds)::int) THEN now() ELSE la.window_start END,
    blocked_until = CASE
        WHEN (CASE WHEN la.window_start <= now() - make_interval(secs => sqlc.arg(window_seconds)::int) THEN 1 ELSE la.attempts + 1 END)
             >= sqlc.arg(max_attempts)::int
        THEN now() + make_interval(secs => sqlc.arg(window_seconds)::int)
        ELSE la.blocked_until END
RETURNING attempts, blocked_until;

-- name: ClearLoginAttempts :exec
DELETE FROM login_attempts WHERE key = $1;

-- name: DeleteStaleLoginAttempts :exec
DELETE FROM login_attempts
WHERE window_start < now() - interval '1 day' AND (blocked_until IS NULL OR blocked_until < now());
