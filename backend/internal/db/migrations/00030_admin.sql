-- +goose Up
-- Admin panel foundations: staff roles and suspension on users, inspectable sessions, an
-- append-only audit log, sent announcements and login throttling.

ALTER TABLE users
    ADD COLUMN role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin', 'super_admin')),
    ADD COLUMN suspended_at timestamptz,
    ADD COLUMN suspended_reason text CHECK (char_length(suspended_reason) <= 500),
    ADD COLUMN suspended_by uuid REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN last_login_at timestamptz,
    ADD CONSTRAINT users_suspension_consistent CHECK ((suspended_at IS NULL) = (suspended_reason IS NULL));

CREATE INDEX users_staff_idx ON users (role) WHERE role <> 'user';
CREATE INDEX users_suspended_idx ON users (suspended_at) WHERE suspended_at IS NOT NULL;
CREATE INDEX users_created_idx ON users (created_at DESC, id);
CREATE INDEX users_name_trgm_idx ON users USING gin (name gin_trgm_ops);
CREATE INDEX users_email_trgm_idx ON users USING gin ((email::text) gin_trgm_ops);

-- admin_search_pattern turns free text into a case-insensitive substring pattern for ILIKE,
-- escaping the LIKE wildcards so a search for "50%" matches literally.
-- +goose StatementBegin
CREATE FUNCTION admin_search_pattern(q text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;
-- +goose StatementEnd

-- The platform must keep one active (not suspended) super admin once it has had one. A fresh
-- database with no super admin is unaffected. The advisory lock serialises concurrent demotions
-- so two transactions cannot each remove "the other" last super admin.
-- +goose StatementBegin
CREATE FUNCTION check_remaining_super_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.role = 'super_admin' AND OLD.suspended_at IS NULL THEN
        PERFORM pg_advisory_xact_lock(hashtext('hanichi.super_admins'));
        IF NOT EXISTS (SELECT 1 FROM users WHERE role = 'super_admin' AND suspended_at IS NULL) THEN
            RAISE EXCEPTION 'last_super_admin' USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NULL;
END;
$$;
-- +goose StatementEnd
CREATE CONSTRAINT TRIGGER users_retain_super_admin AFTER UPDATE OF role, suspended_at OR DELETE ON users
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_remaining_super_admin();

-- Sessions get a public id (the token hash stays private) and what an admin needs to recognise them.
ALTER TABLE sessions
    ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    ADD COLUMN last_seen_at timestamptz,
    ADD COLUMN ip inet,
    ADD COLUMN user_agent text CHECK (char_length(user_agent) <= 300);

-- Audit rows outlive the accounts they mention: actor_id has no foreign key on purpose, and
-- actor_label keeps a readable snapshot (the actor's email, 'cli' or 'bootstrap').
CREATE TABLE admin_audit_logs (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    uuid,
    actor_label text NOT NULL CHECK (char_length(actor_label) BETWEEN 1 AND 320),
    action      text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 100),
    target_type text NOT NULL CHECK (char_length(target_type) BETWEEN 1 AND 50),
    target_id   text CHECK (char_length(target_id) <= 100),
    details     jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
    ip          inet,
    user_agent  text CHECK (char_length(user_agent) <= 300),
    request_id  text CHECK (char_length(request_id) <= 200),
    created_at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX admin_audit_logs_created_idx ON admin_audit_logs (created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_actor_idx ON admin_audit_logs (actor_id, created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_action_idx ON admin_audit_logs (action, created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_target_idx ON admin_audit_logs (target_type, target_id);

-- Append-only: rows can only be changed or removed by a maintenance session that sets
-- `SET LOCAL hanichi.audit_purge = 'on'`.
-- +goose StatementBegin
CREATE FUNCTION admin_audit_logs_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF current_setting('hanichi.audit_purge', true) = 'on' THEN
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;
    RAISE EXCEPTION 'admin_audit_logs is append-only' USING ERRCODE = '42501';
END;
$$;
-- +goose StatementEnd
CREATE TRIGGER admin_audit_logs_append_only BEFORE UPDATE OR DELETE ON admin_audit_logs
FOR EACH ROW EXECUTE FUNCTION admin_audit_logs_append_only();
CREATE TRIGGER admin_audit_logs_no_truncate BEFORE TRUNCATE ON admin_audit_logs
FOR EACH STATEMENT EXECUTE FUNCTION admin_audit_logs_append_only();

CREATE TABLE admin_announcements (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title            text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
    body             text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    link             text CHECK (char_length(link) <= 300),
    audience         text NOT NULL CHECK (audience IN ('all', 'role', 'group')),
    target_role      text CHECK (target_role IN ('user', 'moderator', 'admin', 'super_admin')),
    target_team_id   uuid REFERENCES teams (id) ON DELETE SET NULL,
    recipient_count  int NOT NULL DEFAULT 0 CHECK (recipient_count >= 0),
    created_by       uuid REFERENCES users (id) ON DELETE SET NULL,
    created_by_label text NOT NULL CHECK (char_length(created_by_label) BETWEEN 1 AND 320),
    created_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT admin_announcements_role_target CHECK ((audience = 'role') = (target_role IS NOT NULL))
);
CREATE INDEX admin_announcements_created_idx ON admin_announcements (created_at DESC, id DESC);

-- Failed sign-in counters, keyed by a hashed email ("email:<sha256>") or a client IP ("ip:<addr>").
CREATE TABLE login_attempts (
    key           text PRIMARY KEY CHECK (char_length(key) <= 200),
    attempts      int NOT NULL DEFAULT 0,
    window_start  timestamptz NOT NULL DEFAULT now(),
    blocked_until timestamptz
);
CREATE INDEX login_attempts_window_idx ON login_attempts (window_start);

-- +goose Down
DROP TABLE login_attempts;
DROP TABLE admin_announcements;
DROP TRIGGER admin_audit_logs_no_truncate ON admin_audit_logs;
DROP TRIGGER admin_audit_logs_append_only ON admin_audit_logs;
DROP FUNCTION admin_audit_logs_append_only();
DROP TABLE admin_audit_logs;
ALTER TABLE sessions
    DROP COLUMN user_agent,
    DROP COLUMN ip,
    DROP COLUMN last_seen_at,
    DROP COLUMN id;
DROP TRIGGER users_retain_super_admin ON users;
DROP FUNCTION check_remaining_super_admin();
DROP FUNCTION admin_search_pattern(text);
DROP INDEX users_email_trgm_idx;
DROP INDEX users_name_trgm_idx;
DROP INDEX users_created_idx;
DROP INDEX users_suspended_idx;
DROP INDEX users_staff_idx;
ALTER TABLE users
    DROP CONSTRAINT users_suspension_consistent,
    DROP COLUMN last_login_at,
    DROP COLUMN suspended_by,
    DROP COLUMN suspended_reason,
    DROP COLUMN suspended_at,
    DROP COLUMN role;
