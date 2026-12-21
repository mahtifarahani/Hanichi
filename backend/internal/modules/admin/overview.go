package admin

import (
	"context"
	"time"

	openapi "github.com/oapi-codegen/runtime/types"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

// Me describes the signed-in staff member and what they may do.
func (s *Service) Me(ctx context.Context, a Actor) (api.AdminMe, error) {
	u, err := s.q.AdminGetUser(ctx, a.ID)
	if err != nil {
		return api.AdminMe{}, err
	}
	return api.AdminMe{Id: u.ID, Email: openapi.Email(u.Email), Name: u.Name, AvatarKey: strPtr(u.AvatarKey),
		Role: api.AdminRole(a.Role), Permissions: PermissionsForRole(a.Role)}, nil
}

func (s *Service) Overview(ctx context.Context, a Actor) (api.AdminOverview, error) {
	var out api.AdminOverview
	if err := a.require(PermOverviewRead); err != nil {
		return out, err
	}
	users, err := s.q.AdminOverviewUsers(ctx)
	if err != nil {
		return out, err
	}
	out.Users = api.AdminOverviewUsers{Total: int(users.Total), New7d: int(users.New7d), New30d: int(users.New30d),
		Suspended: int(users.Suspended), Staff: int(users.Staff), Dau: int(users.Dau), Wau: int(users.Wau), Mau: int(users.Mau)}
	projects, err := s.q.AdminOverviewProjects(ctx)
	if err != nil {
		return out, err
	}
	out.Projects = api.AdminOverviewProjects{Total: int(projects.Total), Active: int(projects.Active),
		Planned: int(projects.Planned), Queued: int(projects.Queued), Archived: int(projects.Archived),
		FailedSources: int(projects.FailedSources), FailedLessons: int(projects.FailedLessons), FailedPlans: int(projects.FailedPlans)}
	groups, err := s.q.AdminOverviewGroups(ctx)
	if err != nil {
		return out, err
	}
	out.Groups = api.AdminOverviewGroups{Total: int(groups.Total), Public: int(groups.Public), PendingJoinRequests: int(groups.PendingJoinRequests)}
	usage, err := s.q.AdminAIUsageForDay(ctx, time.Now().UTC().Truncate(24*time.Hour))
	if err != nil {
		return out, err
	}
	for _, row := range usage {
		tier := api.AdminAiTierUsage{Requests: int(row.Requests), TokensIn: int(row.TokensIn), TokensOut: int(row.TokensOut)}
		switch row.Tier {
		case "strong":
			out.AiToday.Strong = tier
		case "medium":
			out.AiToday.Medium = tier
		case "weak":
			out.AiToday.Weak = tier
		}
	}
	counts, err := s.riverCounts(ctx)
	if err != nil {
		return out, err
	}
	for _, c := range counts {
		switch c.state {
		case "available":
			out.Jobs.Available += c.count
		case "running":
			out.Jobs.Running += c.count
		case "retryable":
			out.Jobs.Retryable += c.count
		case "discarded":
			out.Jobs.Discarded += c.count
		}
	}
	open, err := s.q.AdminCountOpenAgentJobs(ctx)
	if err != nil {
		return out, err
	}
	out.Jobs.OpenAgentJobs = int(open)
	if out.Storage.MediaBytes, err = s.q.AdminSumMediaBytes(ctx); err != nil {
		return out, err
	}
	out.Storage.UploadsBytes = s.uploadDirSize()
	return out, nil
}

func (s *Service) Timeseries(ctx context.Context, a Actor, metric api.AdminTimeseriesMetric, days int) (api.AdminTimeseries, error) {
	out := api.AdminTimeseries{Metric: metric, Days: api.AdminDays(days), Points: []api.AdminTimeseriesPoint{}}
	if err := a.require(PermOverviewRead); err != nil {
		return out, err
	}
	if days != 7 && days != 30 && days != 90 {
		return out, fieldError("days", "بازهٔ زمانی باید ۷، ۳۰ یا ۹۰ روز باشد.")
	}
	n := int32(days)
	point := func(day time.Time, v int64) {
		out.Points = append(out.Points, api.AdminTimeseriesPoint{Date: openapi.Date{Time: day}, Value: int(v)})
	}
	switch metric {
	case api.AdminTimeseriesMetricSignups:
		rows, err := s.q.AdminTimeseriesSignups(ctx, n)
		for _, r := range rows {
			point(r.Day, r.Value)
		}
		return out, err
	case api.AdminTimeseriesMetricProjectsCreated:
		rows, err := s.q.AdminTimeseriesProjectsCreated(ctx, n)
		for _, r := range rows {
			point(r.Day, r.Value)
		}
		return out, err
	case api.AdminTimeseriesMetricActiveUsers:
		rows, err := s.q.AdminTimeseriesActiveUsers(ctx, n)
		for _, r := range rows {
			point(r.Day, r.Value)
		}
		return out, err
	case api.AdminTimeseriesMetricAiRequests, api.AdminTimeseriesMetricAiTokens:
		rows, err := s.q.AdminAIUsageDaily(ctx, n)
		for _, r := range rows {
			if metric == api.AdminTimeseriesMetricAiRequests {
				point(r.Day, r.StrongRequests+r.MediumRequests+r.WeakRequests)
			} else {
				point(r.Day, r.TokensIn+r.TokensOut)
			}
		}
		return out, err
	default:
		return out, fieldError("metric", "شاخص انتخاب‌شده معتبر نیست.")
	}
}

// --- shared row conversions ---

func projectSummary(r sqlc.AdminListProjectsRow) api.AdminProjectSummary {
	return api.AdminProjectSummary{Id: r.ID, UserId: r.UserID, UserName: r.UserName, UserEmail: r.UserEmail,
		Title: r.Title, Goal: r.Goal, Status: api.ProjectStatus(r.Status), SourceCount: int(r.SourceCount),
		FailedSourceCount: int(r.FailedSourceCount), CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt}
}

func sourceItem(r sqlc.AdminListSourcesRow) api.AdminSourceItem {
	return api.AdminSourceItem{Id: r.ID, ProjectId: r.ProjectID, ProjectTitle: r.ProjectTitle, UserId: r.UserID,
		UserEmail: r.UserEmail, Kind: api.SourceKind(r.Kind), Role: api.SourceRole(r.Role), Title: nonEmpty(r.Title),
		Url: strPtr(r.Url), Status: api.SourceStatus(r.Status), Progress: strPtr(r.Progress), Error: strPtr(r.Error),
		CreatedAt: r.CreatedAt, UpdatedAt: r.UpdatedAt}
}
