-- +goose Up
ALTER TABLE projects DROP CONSTRAINT projects_status_check;
ALTER TABLE projects
    ADD CONSTRAINT projects_status_check
        CHECK (status IN ('draft', 'assessing', 'planned', 'active', 'queued', 'archived'));

ALTER TABLE projects
    ADD COLUMN start_after_project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    ADD CONSTRAINT projects_start_after_not_self_check
        CHECK (start_after_project_id IS NULL OR start_after_project_id <> id);

CREATE INDEX projects_user_start_after_idx
    ON projects (user_id, start_after_project_id)
    WHERE start_after_project_id IS NOT NULL;

-- +goose Down
DROP INDEX projects_user_start_after_idx;
ALTER TABLE projects
    DROP CONSTRAINT projects_start_after_not_self_check,
    DROP COLUMN start_after_project_id;
UPDATE projects SET status = 'draft' WHERE status = 'queued';
ALTER TABLE projects DROP CONSTRAINT projects_status_check;
ALTER TABLE projects
    ADD CONSTRAINT projects_status_check
        CHECK (status IN ('draft', 'assessing', 'planned', 'active', 'archived'));
