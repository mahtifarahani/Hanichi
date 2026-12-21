package db_test

import (
	"context"
	"crypto/rand"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/db/dbtest"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

func text(s string) pgtype.Text { return pgtype.Text{String: s, Valid: true} }

func puuid(id uuid.UUID) pgtype.UUID { return pgtype.UUID{Bytes: id, Valid: true} }

func testEmail() string {
	return "u" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12] + "@example.test"
}

// TestAdminQueries runs every admin query once against a seeded database, so SQL that sqlc
// accepts but Postgres rejects (types, ambiguous columns, NULL scans) fails here.
func TestAdminQueries(t *testing.T) {
	pool := dbtest.New(t)
	q := sqlc.New(pool)
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	must := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	exec := func(sql string, args ...any) {
		t.Helper()
		_, err := pool.Exec(ctx, sql, args...)
		must(err)
	}

	owner := dbtest.User(t, q, testEmail())
	member := dbtest.User(t, q, testEmail())
	exec(`UPDATE users SET name = 'Owner 50%' WHERE id = $1`, owner)

	// A project with a failed source, a plan, a step with a comment, AI usage, a token and an agent job.
	p, err := q.CreateProject(ctx, sqlc.CreateProjectParams{UserID: owner, Title: "Go", Goal: "learn go"})
	must(err)
	var source, plan, step, comment uuid.UUID
	must(pool.QueryRow(ctx, `INSERT INTO sources (project_id, user_id, kind, title, url, status, error, file_path)
		VALUES ($1, $2, 'url', 'docs', 'https://example.test/docs', 'failed', 'boom', 'x/y.pdf') RETURNING id`, p.ID, owner).Scan(&source))
	must(pool.QueryRow(ctx, `INSERT INTO plans (project_id, user_id, status) VALUES ($1, $2, 'failed') RETURNING id`, p.ID, owner).Scan(&plan))
	must(pool.QueryRow(ctx, `INSERT INTO plan_steps (plan_id, user_id, position, title, summary) VALUES ($1, $2, 1, 'Step', 's') RETURNING id`, plan, owner).Scan(&step))
	must(pool.QueryRow(ctx, `INSERT INTO step_comments (anchor_step_id, author_id, text) VALUES ($1, $2, 'needs 50% more') RETURNING id`, step, member).Scan(&comment))
	exec(`INSERT INTO ai_usage (user_id, day, tier, requests, tokens_in, tokens_out) VALUES ($1, (now() AT TIME ZONE 'UTC')::date, 'strong', 3, 100, 50)`, owner)
	exec(`INSERT INTO ai_settings (user_id, tier, provider, model, api_key_ciphertext, api_key_hint, key_version) VALUES ($1, 'weak', 'openai', 'm', '\x00', '…abcd', 1)`, owner)
	secret := make([]byte, 32)
	_, _ = rand.Read(secret)
	var token uuid.UUID
	must(pool.QueryRow(ctx, `INSERT INTO mcp_tokens (user_id, name, prefix, secret_hash, scopes) VALUES ($1, 'cli', 'hn_abc', $2, '{read}') RETURNING id`, owner, secret).Scan(&token))
	fingerprint := make([]byte, 32)
	_, _ = rand.Read(fingerprint)
	var job uuid.UUID
	must(pool.QueryRow(ctx, `INSERT INTO agent_jobs (user_id, fingerprint, tier, kind, title, subject_id, system_prompt, user_content, max_tokens)
		VALUES ($1, $2, 'weak', 'lesson', 'Lesson', $3, 'sys', 'usr', 100) RETURNING id`, owner, fingerprint, uuid.New()).Scan(&job))
	exec(`INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent) VALUES ($1, $2, now() + interval '1 day', '198.51.100.9', 'ua')`, secret, owner)

	// A group whose owner is `owner`, with `member` and a rating.
	tx, err := pool.Begin(ctx)
	must(err)
	var team uuid.UUID
	must(tx.QueryRow(ctx, `INSERT INTO teams (name, access) VALUES ('Gophers', 'public') RETURNING id`).Scan(&team))
	_, err = tx.Exec(ctx, `INSERT INTO team_members (team_id, user_id, role) VALUES ($1, $2, 'owner'), ($1, $3, 'member')`, team, owner, member)
	must(err)
	must(tx.Commit(ctx))
	exec(`INSERT INTO team_ratings (team_id, user_id, stars, comment) VALUES ($1, $2, 4, 'good')`, team, member)
	exec(`UPDATE step_comments SET team_id = $1 WHERE id = $2`, team, comment)

	// Overview and timeseries.
	ou, err := q.AdminOverviewUsers(ctx)
	must(err)
	if ou.Total != 2 || ou.Dau != 0 {
		t.Fatalf("overview users = %+v", ou)
	}
	op, err := q.AdminOverviewProjects(ctx)
	must(err)
	if op.Total != 1 || op.FailedSources != 1 || op.FailedPlans != 1 {
		t.Fatalf("overview projects = %+v", op)
	}
	og, err := q.AdminOverviewGroups(ctx)
	must(err)
	if og.Total != 1 || og.Public != 1 {
		t.Fatalf("overview groups = %+v", og)
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	usage, err := q.AdminAIUsageForDay(ctx, today)
	must(err)
	if len(usage) != 1 || usage[0].Requests != 3 {
		t.Fatalf("usage today = %+v", usage)
	}
	if n, err := q.AdminCountOpenAgentJobs(ctx); err != nil || n != 1 {
		t.Fatalf("open agent jobs = %d %v", n, err)
	}
	_, err = q.AdminSumMediaBytes(ctx)
	must(err)
	signups, err := q.AdminTimeseriesSignups(ctx, 7)
	must(err)
	if len(signups) != 7 || signups[6].Value != 2 {
		t.Fatalf("signups = %+v", signups)
	}
	created, err := q.AdminTimeseriesProjectsCreated(ctx, 30)
	must(err)
	if len(created) != 30 || created[29].Value != 1 {
		t.Fatalf("projects created = %+v", created)
	}
	active, err := q.AdminTimeseriesActiveUsers(ctx, 90)
	must(err)
	if len(active) != 90 {
		t.Fatalf("active users points = %d", len(active))
	}
	daily, err := q.AdminAIUsageDaily(ctx, 7)
	must(err)
	if len(daily) != 7 || daily[6].StrongRequests != 3 || daily[6].TokensIn != 100 {
		t.Fatalf("ai daily = %+v", daily)
	}
	top, err := q.AdminAITopUsers(ctx, sqlc.AdminAITopUsersParams{Days: 7, RowLimit: 10})
	must(err)
	if len(top) != 1 || top[0].UserID != owner {
		t.Fatalf("top users = %+v", top)
	}

	// Users. The search escapes LIKE wildcards: "50%" matches literally.
	users, err := q.AdminListUsers(ctx, sqlc.AdminListUsersParams{Q: text("50%"), Sort: "name", RowLimit: 20})
	must(err)
	if len(users) != 1 || users[0].ID != owner || users[0].ProjectCount != 1 || users[0].ActiveSessions != 1 {
		t.Fatalf("users = %+v", users)
	}
	if n, err := q.AdminCountUsers(ctx, sqlc.AdminCountUsersParams{Q: text("_")}); err != nil || n != 0 {
		t.Fatalf("count '_' = %d %v", n, err)
	}
	for _, sort := range []string{"createdAt", "lastLoginAt", "name"} {
		for _, desc := range []bool{false, true} {
			rows, err := q.AdminListUsers(ctx, sqlc.AdminListUsersParams{Sort: sort, Descending: desc, Status: text("active"), Onboarded: pgtype.Bool{Bool: false, Valid: true}, RowLimit: 20})
			must(err)
			if len(rows) != 2 {
				t.Fatalf("sort %s desc=%v: %d rows", sort, desc, len(rows))
			}
		}
	}
	detail, err := q.AdminGetUser(ctx, owner)
	must(err)
	if detail.McpTokenCount != 1 || detail.AiRequests30d != 3 || detail.AiTokens30d != 150 || detail.GroupCount != 1 {
		t.Fatalf("detail = %+v", detail)
	}
	settings, err := q.AdminListUserAISettings(ctx, owner)
	must(err)
	if len(settings) != 1 || settings[0].ApiKeyHint != "…abcd" {
		t.Fatalf("ai settings = %+v", settings)
	}
	_, err = q.AdminLockUser(ctx, owner)
	must(err)
	n, err := q.AdminUpdateUserProfile(ctx, sqlc.AdminUpdateUserProfileParams{ID: member, SetHandle: true, Handle: text("member_1"), SetBio: true, ProfileShared: pgtype.Bool{Bool: true, Valid: true}})
	must(err)
	if n != 1 {
		t.Fatal("profile not updated")
	}
	n, err = q.AdminSetUserRole(ctx, sqlc.AdminSetUserRoleParams{ID: member, Role: "moderator"})
	must(err)
	if n != 1 {
		t.Fatal("role not set")
	}
	n, err = q.AdminSuspendUser(ctx, sqlc.AdminSuspendUserParams{ID: member, Reason: "spam", SuspendedBy: puuid(owner)})
	must(err)
	if n != 1 {
		t.Fatal("not suspended")
	}
	if n, err := q.AdminCountUsers(ctx, sqlc.AdminCountUsersParams{Status: text("suspended"), Role: text("moderator")}); err != nil || n != 1 {
		t.Fatalf("suspended moderators = %d %v", n, err)
	}
	n, err = q.AdminUnsuspendUser(ctx, member)
	must(err)
	if n != 1 {
		t.Fatal("not unsuspended")
	}
	sessions, err := q.AdminListUserSessions(ctx, owner)
	must(err)
	if len(sessions) != 1 || sessions[0].Ip != "198.51.100.9" {
		t.Fatalf("sessions = %+v", sessions)
	}
	if n, err := q.AdminDeleteUserSession(ctx, sqlc.AdminDeleteUserSessionParams{ID: sessions[0].ID, UserID: member}); err != nil || n != 0 {
		t.Fatalf("other user's session deleted: %d %v", n, err)
	}
	paths, err := q.AdminListUserUploadPaths(ctx, owner)
	must(err)
	if len(paths) != 1 || paths[0] != "x/y.pdf" {
		t.Fatalf("upload paths = %v", paths)
	}
	userProjects, err := q.AdminListUserProjects(ctx, owner)
	must(err)
	if len(userProjects) != 1 || userProjects[0].FailedSourceCount != 1 {
		t.Fatalf("user projects = %+v", userProjects)
	}

	// Projects and sources.
	projects, err := q.AdminListProjects(ctx, sqlc.AdminListProjectsParams{HasFailedSources: pgtype.Bool{Bool: true, Valid: true}, UserID: puuid(owner), Sort: "title", RowLimit: 20})
	must(err)
	if len(projects) != 1 {
		t.Fatalf("projects = %+v", projects)
	}
	if n, err := q.AdminCountProjects(ctx, sqlc.AdminCountProjectsParams{HasFailedSources: pgtype.Bool{Bool: false, Valid: true}}); err != nil || n != 0 {
		t.Fatalf("projects without failures = %d %v", n, err)
	}
	pd, err := q.AdminGetProject(ctx, p.ID)
	must(err)
	if !pd.PlanStatus.Valid || pd.PlanStatus.String != "failed" || pd.AssessmentStatus.Valid {
		t.Fatalf("project detail = %+v", pd)
	}
	if o, err := q.AdminGetProjectOwner(ctx, p.ID); err != nil || o != owner {
		t.Fatalf("owner = %v %v", o, err)
	}
	_, err = q.AdminListProjectUploadPaths(ctx, p.ID)
	must(err)
	_, err = q.AdminListProjectSources(ctx, p.ID)
	must(err)
	sources, err := q.AdminListSources(ctx, sqlc.AdminListSourcesParams{Q: text("docs"), Status: text("failed"), Kind: text("url"), RowLimit: 20})
	must(err)
	if len(sources) != 1 || sources[0].ID != source {
		t.Fatalf("sources = %+v", sources)
	}
	if n, err := q.AdminCountSources(ctx, sqlc.AdminCountSourcesParams{}); err != nil || n != 1 {
		t.Fatalf("source count = %d %v", n, err)
	}
	_, err = q.AdminGetSource(ctx, source)
	must(err)

	// Groups.
	for _, sort := range []string{"createdAt", "memberCount", "rating"} {
		groups, err := q.AdminListGroups(ctx, sqlc.AdminListGroupsParams{Sort: sort, Descending: true, Access: text("public"), RowLimit: 20})
		must(err)
		if len(groups) != 1 || groups[0].MemberCount != 2 || groups[0].AvgRating != 4 || groups[0].OwnerName != "Owner 50%" {
			t.Fatalf("groups = %+v", groups)
		}
	}
	if n, err := q.AdminCountGroups(ctx, sqlc.AdminCountGroupsParams{Q: text("goph")}); err != nil || n != 1 {
		t.Fatalf("group count = %d %v", n, err)
	}
	g, err := q.AdminGetGroup(ctx, team)
	must(err)
	if g.RatingCount != 1 {
		t.Fatalf("group = %+v", g)
	}
	members, err := q.AdminListGroupMembers(ctx, team)
	must(err)
	if len(members) != 2 || members[0].Role != "owner" {
		t.Fatalf("members = %+v", members)
	}
	_, err = q.AdminListGroupProjects(ctx, team)
	must(err)
	reviews, err := q.AdminListGroupReviews(ctx, team)
	must(err)
	if len(reviews) != 1 {
		t.Fatalf("reviews = %+v", reviews)
	}
	n, err = q.AdminUpdateGroup(ctx, sqlc.AdminUpdateGroupParams{ID: team, Name: text("Gophers 2"), SetDescription: true, Description: text("d"), Category: text("programming")})
	must(err)
	if n != 1 {
		t.Fatal("group not updated")
	}
	code, err := q.AdminRegenerateGroupCode(ctx, team)
	must(err)
	if len(code) != 8 {
		t.Fatalf("code = %q", code)
	}
	if _, err := q.AdminGetGroupMember(ctx, sqlc.AdminGetGroupMemberParams{TeamID: team, UserID: member}); err != nil {
		t.Fatal(err)
	}
	// Transfer ownership, then the old owner (now manager) can be removed.
	tx, err = pool.Begin(ctx)
	must(err)
	n, err = sqlc.New(tx).AdminTransferGroupOwner(ctx, sqlc.AdminTransferGroupOwnerParams{TeamID: team, NewOwnerID: member})
	must(err)
	must(tx.Commit(ctx))
	if n != 2 {
		t.Fatalf("transfer touched %d rows", n)
	}
	if _, err := q.AdminDeleteGroupMember(ctx, sqlc.AdminDeleteGroupMemberParams{TeamID: team, UserID: member}); err == nil {
		t.Fatal("last owner removed")
	}

	// Comments.
	comments, err := q.AdminListComments(ctx, sqlc.AdminListCommentsParams{Q: text("50%"), TeamID: puuid(team), Kind: text("comment"), RowLimit: 20})
	must(err)
	if len(comments) != 1 || !comments[0].TeamName.Valid || comments[0].ProjectID != p.ID {
		t.Fatalf("comments = %+v", comments)
	}
	if n, err := q.AdminSoftDeleteComment(ctx, comment); err != nil || n != 1 {
		t.Fatalf("soft delete = %d %v", n, err)
	}
	if n, err := q.AdminCountComments(ctx, sqlc.AdminCountCommentsParams{}); err != nil || n != 0 {
		t.Fatalf("visible comments = %d %v", n, err)
	}
	if n, err := q.AdminCountComments(ctx, sqlc.AdminCountCommentsParams{IncludeDeleted: true}); err != nil || n != 1 {
		t.Fatalf("all comments = %d %v", n, err)
	}
	if n, err := q.AdminRestoreComment(ctx, comment); err != nil || n != 1 {
		t.Fatalf("restore = %d %v", n, err)
	}
	_, err = q.AdminGetComment(ctx, comment)
	must(err)

	// MCP tokens and agent jobs.
	tokens, err := q.AdminListMCPTokens(ctx, sqlc.AdminListMCPTokensParams{Q: text("hn_"), RowLimit: 20})
	must(err)
	if len(tokens) != 1 {
		t.Fatalf("tokens = %+v", tokens)
	}
	if n, err := q.AdminCountMCPTokens(ctx, pgtype.Text{}); err != nil || n != 1 {
		t.Fatalf("token count = %d %v", n, err)
	}
	jobs, err := q.AdminListAgentJobs(ctx, sqlc.AdminListAgentJobsParams{Status: text("pending"), RowLimit: 20})
	must(err)
	if len(jobs) != 1 || jobs[0].ID != job {
		t.Fatalf("agent jobs = %+v", jobs)
	}
	if n, err := q.AdminCountAgentJobs(ctx, sqlc.AdminCountAgentJobsParams{Kind: text("lesson")}); err != nil || n != 1 {
		t.Fatalf("agent job count = %d %v", n, err)
	}
	if u, err := q.AdminExpireAgentJob(ctx, job); err != nil || u != owner {
		t.Fatalf("expire = %v %v", u, err)
	}
	if ok, err := q.AdminAgentJobExists(ctx, job); err != nil || !ok {
		t.Fatalf("exists = %v %v", ok, err)
	}
	_, err = q.AdminExpireUserAgentJobs(ctx, owner)
	must(err)
	if _, err := q.AdminDeleteMCPToken(ctx, token); err != nil {
		t.Fatal(err)
	}
	_, err = q.AdminDeleteUserMCPTokens(ctx, owner)
	must(err)

	// Announcements.
	for _, tc := range []struct {
		audience string
		role     pgtype.Text
		team     pgtype.UUID
		want     int
	}{{"all", pgtype.Text{}, pgtype.UUID{}, 2}, {"role", text("moderator"), pgtype.UUID{}, 1}, {"group", pgtype.Text{}, puuid(team), 2}} {
		ids, err := q.AdminAnnouncementTargetUsers(ctx, sqlc.AdminAnnouncementTargetUsersParams{Audience: tc.audience, TargetRole: tc.role, TargetTeamID: tc.team})
		must(err)
		if len(ids) != tc.want {
			t.Fatalf("%s recipients = %d", tc.audience, len(ids))
		}
	}
	ann, err := q.AdminInsertAnnouncement(ctx, sqlc.AdminInsertAnnouncementParams{Title: "Hi", Body: "Body", Audience: "role", TargetRole: text("moderator"), RecipientCount: 1, CreatedBy: puuid(owner), CreatedByLabel: "staff"})
	must(err)
	if n, err := q.AdminInsertAnnouncementNotifications(ctx, sqlc.AdminInsertAnnouncementNotificationsParams{Title: ann.Title, Body: text(ann.Body), UserIds: []uuid.UUID{owner, member}}); err != nil || n != 2 {
		t.Fatalf("notifications = %d %v", n, err)
	}
	if list, err := q.AdminListAnnouncements(ctx, sqlc.AdminListAnnouncementsParams{RowLimit: 20}); err != nil || len(list) != 1 {
		t.Fatalf("announcements = %v %v", list, err)
	}
	if n, err := q.AdminCountAnnouncements(ctx); err != nil || n != 1 {
		t.Fatalf("announcement count = %d %v", n, err)
	}

	// Audit log keyset pagination.
	for i := 0; i < 3; i++ {
		_, err := q.AdminInsertAuditLog(ctx, sqlc.AdminInsertAuditLogParams{ActorID: puuid(owner), ActorLabel: "staff", Action: "user.suspend", TargetType: "user", TargetID: text(member.String()), Details: []byte(`{}`)})
		must(err)
	}
	page1, err := q.AdminListAuditLogs(ctx, sqlc.AdminListAuditLogsParams{Action: text("user.suspend"), ActorID: puuid(owner), RowLimit: 2})
	must(err)
	if len(page1) != 2 || page1[0].Ip != "" {
		t.Fatalf("page1 = %+v", page1)
	}
	last := page1[1]
	page2, err := q.AdminListAuditLogs(ctx, sqlc.AdminListAuditLogsParams{RowLimit: 2, CursorCreatedAt: &last.CreatedAt, CursorID: puuid(last.ID)})
	must(err)
	if len(page2) != 1 {
		t.Fatalf("page2 = %+v", page2)
	}

	// Login throttle bookkeeping.
	for i := 0; i < 3; i++ {
		_, err := q.RecordLoginFailure(ctx, sqlc.RecordLoginFailureParams{Key: "ip:test", MaxAttempts: 3, WindowSeconds: 60})
		must(err)
	}
	if until, err := q.GetLoginBlock(ctx, []string{"ip:test", "email:none"}); err != nil || until == nil {
		t.Fatalf("block = %v %v", until, err)
	}
	must(q.ClearLoginAttempts(ctx, "ip:test"))
	must(q.DeleteStaleLoginAttempts(ctx))

	// Deletes last: sessions, project, group, user.
	if n, err := q.AdminDeleteUserSessions(ctx, owner); err != nil || n != 1 {
		t.Fatalf("delete sessions = %d %v", n, err)
	}
	if n, err := q.AdminDeleteGroupReview(ctx, sqlc.AdminDeleteGroupReviewParams{TeamID: team, UserID: member}); err != nil || n != 1 {
		t.Fatalf("delete review = %d %v", n, err)
	}
	if n, err := q.AdminDeleteProject(ctx, p.ID); err != nil || n != 1 {
		t.Fatalf("delete project = %d %v", n, err)
	}
	if n, err := q.AdminDeleteGroup(ctx, team); err != nil || n != 1 {
		t.Fatalf("delete group = %d %v", n, err)
	}
	if n, err := q.AdminDeleteUser(ctx, owner); err != nil || n != 1 {
		t.Fatalf("delete user = %d %v", n, err)
	}
}
