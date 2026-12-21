package admin

import (
	"context"
	"errors"
	"net/url"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	openapi "github.com/oapi-codegen/runtime/types"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/realtime"
)

var handlePattern = regexp.MustCompile(`^[a-z0-9_]{3,30}$`)

func (s *Service) ListUsers(ctx context.Context, a Actor, p api.AdminListUsersParams) (api.AdminUserPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminUserPage{Items: []api.AdminUserSummary{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermUsersRead); err != nil {
		return out, err
	}
	filter := sqlc.AdminCountUsersParams{Q: text(p.Q), Role: enumText(p.Role), Status: enumText(p.Status),
		Onboarded: boolArg(p.Onboarded), CreatedFrom: p.CreatedFrom, CreatedTo: p.CreatedTo}
	rows, err := s.q.AdminListUsers(ctx, sqlc.AdminListUsersParams{Q: filter.Q, Role: filter.Role, Status: filter.Status,
		Onboarded: filter.Onboarded, CreatedFrom: filter.CreatedFrom, CreatedTo: filter.CreatedTo,
		Sort: sortKey(p.Sort, "createdAt"), Descending: descending(p.Order), RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountUsers(ctx, filter)
	if err != nil {
		return out, err
	}
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, api.AdminUserSummary{Id: r.ID, Email: openapi.Email(r.Email), Name: r.Name,
			Handle: strPtr(r.Handle), AvatarKey: strPtr(r.AvatarKey), Role: api.AdminRole(r.Role),
			SuspendedAt: r.SuspendedAt, SuspendedReason: strPtr(r.SuspendedReason), OnboardedAt: r.OnboardedAt,
			LastLoginAt: r.LastLoginAt, CreatedAt: r.CreatedAt, ProjectCount: int(r.ProjectCount),
			ActiveSessions: int(r.ActiveSessions)})
	}
	return out, nil
}

func (s *Service) GetUser(ctx context.Context, a Actor, id uuid.UUID) (api.AdminUserDetail, error) {
	if err := a.require(PermUsersRead); err != nil {
		return api.AdminUserDetail{}, err
	}
	return s.userDetail(ctx, s.q, id)
}

func (s *Service) userDetail(ctx context.Context, q *sqlc.Queries, id uuid.UUID) (api.AdminUserDetail, error) {
	u, err := q.AdminGetUser(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return api.AdminUserDetail{}, errUserNotFound
	}
	if err != nil {
		return api.AdminUserDetail{}, err
	}
	settings, err := q.AdminListUserAISettings(ctx, id)
	if err != nil {
		return api.AdminUserDetail{}, err
	}
	out := api.AdminUserDetail{Id: u.ID, Email: openapi.Email(u.Email), Name: u.Name, Handle: strPtr(u.Handle),
		AvatarKey: strPtr(u.AvatarKey), Role: api.AdminRole(u.Role), SuspendedAt: u.SuspendedAt,
		SuspendedReason: strPtr(u.SuspendedReason), SuspendedBy: uuidPtr(u.SuspendedBy), OnboardedAt: u.OnboardedAt,
		LastLoginAt: u.LastLoginAt, CreatedAt: u.CreatedAt, Bio: nonEmpty(u.Bio), ProfileShared: u.ProfileShared,
		ProjectCount: int(u.ProjectCount), ActiveSessions: int(u.ActiveSessions), GroupCount: int(u.GroupCount),
		CardCount: int(u.CardCount), McpTokenCount: int(u.McpTokenCount), AiRequests30d: int(u.AiRequests30d),
		AiTokens30d: int(u.AiTokens30d), AiSettings: []api.AdminAiSetting{}}
	for _, st := range settings {
		out.AiSettings = append(out.AiSettings, api.AdminAiSetting{Tier: api.AiTier(st.Tier), Provider: st.Provider,
			Model: st.Model, BaseUrl: safeBaseURL(st.BaseUrl), KeyHint: st.ApiKeyHint, UpdatedAt: st.UpdatedAt})
	}
	return out, nil
}

// safeBaseURL drops credentials, query and fragment from a provider base URL before showing it.
func safeBaseURL(raw pgtype.Text) *string {
	if !raw.Valid || raw.String == "" {
		return nil
	}
	u, err := url.Parse(raw.String)
	if err != nil || u.Host == "" {
		return nil
	}
	clean := (&url.URL{Scheme: u.Scheme, Host: u.Host, Path: u.Path}).String()
	return &clean
}

// lockTarget locks the target account and checks that the actor outranks it (or is acting on itself
// when allowSelf).
func lockTarget(ctx context.Context, q *sqlc.Queries, a Actor, id uuid.UUID, allowSelf bool) (sqlc.AdminLockUserRow, error) {
	target, err := q.AdminLockUser(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return target, errUserNotFound
	}
	if err != nil {
		return target, err
	}
	if id == a.ID {
		if !allowSelf {
			return target, errSelfAction
		}
		return target, nil
	}
	if !CanActOn(a.Role, target.Role) {
		return target, errInsufficient
	}
	return target, nil
}

func (s *Service) UpdateUser(ctx context.Context, a Actor, id uuid.UUID, in api.AdminUserPatch) (api.AdminUserDetail, error) {
	if err := a.require(PermContentModerate); err != nil {
		return api.AdminUserDetail{}, err
	}
	params := sqlc.AdminUpdateUserProfileParams{ID: id, ProfileShared: boolArg(in.ProfileShared)}
	changed := []string{}
	if in.Name != nil {
		name := strings.TrimSpace(*in.Name)
		if name == "" || utf8.RuneCountInString(name) > 100 || strings.ContainsRune(name, 0) {
			return api.AdminUserDetail{}, fieldError("name", "نام باید بین ۱ تا ۱۰۰ نویسه باشد.")
		}
		params.Name = pgtype.Text{String: name, Valid: true}
		changed = append(changed, "name")
	}
	if in.Handle != nil {
		params.SetHandle = true
		if h := strings.TrimSpace(*in.Handle); h != "" {
			if !handlePattern.MatchString(h) {
				return api.AdminUserDetail{}, fieldError("handle", "شناسه باید ۳ تا ۳۰ نویسه از حروف کوچک انگلیسی، رقم یا _ باشد.")
			}
			params.Handle = pgtype.Text{String: h, Valid: true}
		}
		changed = append(changed, "handle")
	}
	if in.Bio != nil {
		bio := strings.TrimSpace(*in.Bio)
		if utf8.RuneCountInString(bio) > 160 || strings.ContainsRune(bio, 0) {
			return api.AdminUserDetail{}, fieldError("bio", "معرفی حداکثر ۱۶۰ نویسه است.")
		}
		params.SetBio = true
		params.Bio = pgtype.Text{String: bio, Valid: true}
		changed = append(changed, "bio")
	}
	if in.ProfileShared != nil {
		changed = append(changed, "profileShared")
	}
	var out api.AdminUserDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if _, err := lockTarget(ctx, q, a, id, true); err != nil {
			return err
		}
		if _, err := q.AdminUpdateUserProfile(ctx, params); err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionUserUpdate, "user", id.String(), map[string]any{"fields": changed}); err != nil {
			return err
		}
		var err error
		out, err = s.userDetail(ctx, q, id)
		return err
	})
	return out, err
}

func (s *Service) SetUserRole(ctx context.Context, a Actor, id uuid.UUID, role api.AdminRole) (api.AdminUserDetail, error) {
	if err := a.require(PermUsersRoles); err != nil {
		return api.AdminUserDetail{}, err
	}
	if !role.Valid() {
		return api.AdminUserDetail{}, fieldError("role", "نقش انتخاب‌شده معتبر نیست.")
	}
	var out api.AdminUserDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		target, err := lockTarget(ctx, q, a, id, false)
		if err != nil {
			return err
		}
		if target.Role != string(role) {
			if _, err := q.AdminSetUserRole(ctx, sqlc.AdminSetUserRoleParams{ID: id, Role: string(role)}); err != nil {
				return err
			}
			if role == api.AdminRoleUser {
				// Former staff keep no admin panel tokens.
				if _, err := q.DeleteAdminMCPTokensOfUser(ctx, id); err != nil {
					return err
				}
			}
			if err := writeAudit(ctx, q, a, actionUserRoleChange, "user", id.String(),
				map[string]any{"from": target.Role, "to": string(role)}); err != nil {
				return err
			}
		}
		out, err = s.userDetail(ctx, q, id)
		return err
	})
	return out, err
}

func (s *Service) SuspendUser(ctx context.Context, a Actor, id uuid.UUID, in api.AdminSuspendRequest) (api.AdminUserDetail, error) {
	if err := a.require(PermUsersSuspend); err != nil {
		return api.AdminUserDetail{}, err
	}
	reason := strings.TrimSpace(in.Reason)
	if reason == "" || utf8.RuneCountInString(reason) > 500 || strings.ContainsRune(reason, 0) {
		return api.AdminUserDetail{}, fieldError("reason", "دلیل تعلیق باید بین ۱ تا ۵۰۰ نویسه باشد.")
	}
	revokeTokens := in.RevokeMcpTokens != nil && *in.RevokeMcpTokens
	cancelJobs := in.CancelJobs != nil && *in.CancelJobs
	var out api.AdminUserDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		if _, err := lockTarget(ctx, q, a, id, false); err != nil {
			return err
		}
		n, err := q.AdminSuspendUser(ctx, sqlc.AdminSuspendUserParams{ID: id, Reason: reason,
			SuspendedBy: pgtype.UUID{Bytes: a.ID, Valid: true}})
		if err != nil {
			return err
		}
		if n == 0 {
			return errAlreadySuspend
		}
		details := map[string]any{"reason": reason, "revokeMcpTokens": revokeTokens, "cancelJobs": cancelJobs}
		if details["sessionsRevoked"], err = q.AdminDeleteUserSessions(ctx, id); err != nil {
			return err
		}
		if revokeTokens {
			if details["mcpTokensRevoked"], err = q.AdminDeleteUserMCPTokens(ctx, id); err != nil {
				return err
			}
			if details["adminMcpTokensRevoked"], err = q.DeleteAdminMCPTokensOfUser(ctx, id); err != nil {
				return err
			}
		}
		if cancelJobs {
			if details["agentJobsExpired"], err = q.AdminExpireUserAgentJobs(ctx, id); err != nil {
				return err
			}
			if details["jobsCancelled"], err = s.cancelUserJobs(ctx, tx, id); err != nil {
				return err
			}
		}
		if err := realtime.PublishSessionRevoked(ctx, tx, id); err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionUserSuspend, "user", id.String(), details); err != nil {
			return err
		}
		out, err = s.userDetail(ctx, q, id)
		return err
	})
	return out, err
}

func (s *Service) UnsuspendUser(ctx context.Context, a Actor, id uuid.UUID) (api.AdminUserDetail, error) {
	if err := a.require(PermUsersSuspend); err != nil {
		return api.AdminUserDetail{}, err
	}
	var out api.AdminUserDetail
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if _, err := lockTarget(ctx, q, a, id, false); err != nil {
			return err
		}
		n, err := q.AdminUnsuspendUser(ctx, id)
		if err != nil {
			return err
		}
		if n == 0 {
			return errNotSuspended
		}
		if err := writeAudit(ctx, q, a, actionUserUnsuspend, "user", id.String(), nil); err != nil {
			return err
		}
		out, err = s.userDetail(ctx, q, id)
		return err
	})
	return out, err
}

func (s *Service) ListUserSessions(ctx context.Context, a Actor, id uuid.UUID) (api.AdminSessionList, error) {
	out := api.AdminSessionList{Items: []api.AdminSession{}}
	if err := a.require(PermUsersSessions); err != nil {
		return out, err
	}
	target, err := s.q.AdminGetUser(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return out, errUserNotFound
	}
	if err != nil {
		return out, err
	}
	if id != a.ID && !CanActOn(a.Role, target.Role) {
		return out, errInsufficient
	}
	rows, err := s.q.AdminListUserSessions(ctx, id)
	for _, r := range rows {
		out.Items = append(out.Items, api.AdminSession{Id: r.ID, CreatedAt: r.CreatedAt, ExpiresAt: r.ExpiresAt,
			LastSeenAt: r.LastSeenAt, Ip: nonEmpty(r.Ip), UserAgent: strPtr(r.UserAgent)})
	}
	return out, err
}

// RevokeUserSessions signs the user out everywhere, or of one session when sessionID is set.
func (s *Service) RevokeUserSessions(ctx context.Context, a Actor, id uuid.UUID, sessionID *uuid.UUID) error {
	if err := a.require(PermUsersSessions); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		if _, err := lockTarget(ctx, q, a, id, true); err != nil {
			return err
		}
		details := map[string]any{}
		if sessionID != nil {
			n, err := q.AdminDeleteUserSession(ctx, sqlc.AdminDeleteUserSessionParams{ID: *sessionID, UserID: id})
			if err != nil {
				return err
			}
			if n == 0 {
				return errNotFound
			}
			details["sessionId"] = sessionID.String()
			if err := realtime.PublishSessionRevoked(ctx, tx, id, *sessionID); err != nil {
				return err
			}
		} else {
			n, err := q.AdminDeleteUserSessions(ctx, id)
			if err != nil {
				return err
			}
			details["sessionsRevoked"] = n
			if err := realtime.PublishSessionRevoked(ctx, tx, id); err != nil {
				return err
			}
		}
		return writeAudit(ctx, q, a, actionUserSessionsRevoke, "user", id.String(), details)
	})
}

func (s *Service) ListUserProjects(ctx context.Context, a Actor, id uuid.UUID) (api.AdminUserProjectList, error) {
	out := api.AdminUserProjectList{Items: []api.AdminProjectSummary{}}
	if err := a.require(PermUsersRead); err != nil {
		return out, err
	}
	if _, err := s.q.AdminGetUser(ctx, id); errors.Is(err, pgx.ErrNoRows) {
		return out, errUserNotFound
	} else if err != nil {
		return out, err
	}
	rows, err := s.q.AdminListUserProjects(ctx, id)
	for _, r := range rows {
		out.Items = append(out.Items, projectSummary(sqlc.AdminListProjectsRow(r)))
	}
	return out, err
}

// DeleteUser removes the account and everything it owns. The caller must retype its email.
func (s *Service) DeleteUser(ctx context.Context, a Actor, id uuid.UUID, confirmEmail string) error {
	if err := a.require(PermUsersDelete); err != nil {
		return err
	}
	var files []string
	err := s.inTx(ctx, func(q *sqlc.Queries, tx pgx.Tx) error {
		target, err := lockTarget(ctx, q, a, id, false)
		if err != nil {
			return err
		}
		if !strings.EqualFold(strings.TrimSpace(confirmEmail), target.Email) {
			return fieldError("confirmEmail", "ایمیل واردشده با ایمیل کاربر یکسان نیست.")
		}
		if files, err = q.AdminListUserUploadPaths(ctx, id); err != nil {
			return err
		}
		cancelled, err := s.cancelUserJobs(ctx, tx, id)
		if err != nil {
			return err
		}
		if err := realtime.PublishSessionRevoked(ctx, tx, id); err != nil {
			return err
		}
		if _, err := q.AdminDeleteUser(ctx, id); err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionUserDelete, "user", id.String(), map[string]any{
			"email": target.Email, "role": target.Role, "files": len(files), "jobsCancelled": cancelled})
	})
	if err != nil {
		return err
	}
	if err := s.files.Remove(files...); err != nil {
		s.log.Warn("admin: remove deleted user's files", "err", err)
	}
	return nil
}
