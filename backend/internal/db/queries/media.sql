-- name: InsertLessonMedia :one
INSERT INTO lesson_media (user_id, project_id, mime_type, storage_path, alt, byte_size)
VALUES ($1, sqlc.narg(project_id)::uuid, $2, $3, $4, $5)
RETURNING *;

-- name: GetLessonMedia :one
SELECT * FROM lesson_media WHERE id = $1;
