-- +goose Up
CREATE TABLE lesson_media (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    project_id   uuid REFERENCES projects (id) ON DELETE SET NULL,
    mime_type    text NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/svg+xml')),
    storage_path text NOT NULL,
    alt          text NOT NULL DEFAULT '',
    byte_size    int  NOT NULL CHECK (byte_size > 0),
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lesson_media_user_idx ON lesson_media (user_id, created_at DESC);

-- +goose Down
DROP TABLE lesson_media;
