-- +goose Up
-- Admin panel MCP tokens (hca_...): separate from learner MCP tokens (hcp_...), owned by staff.
-- The owner's live role and suspension are checked on every request, so demoting or suspending
-- a staff member disables their tokens at once.
CREATE TABLE admin_mcp_tokens (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    prefix       text NOT NULL,
    secret_hash  bytea NOT NULL UNIQUE CHECK (octet_length(secret_hash) = 32),
    scopes       text[] NOT NULL CHECK (
        cardinality(scopes) BETWEEN 1 AND 4 AND scopes <@ ARRAY['read', 'moderate', 'ops', 'write']
    ),
    created_at   timestamptz NOT NULL DEFAULT now(),
    last_used_at timestamptz,
    rate_minute  timestamptz,
    rate_count   int NOT NULL DEFAULT 0
);
CREATE INDEX admin_mcp_tokens_user_idx ON admin_mcp_tokens (user_id, created_at DESC);

-- +goose Down
DROP TABLE admin_mcp_tokens;
