package admin

import (
	"context"
	"errors"
	"net/url"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	openapi "github.com/oapi-codegen/runtime/types"

	"github.com/mahtifarahani/hanichi/backend/internal/ai"
	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

// AIConfig describes the server default AI tiers without keys or full URLs.
func (s *Service) AIConfig(_ context.Context, a Actor) (api.AdminAiConfig, error) {
	out := api.AdminAiConfig{AllowPrivateBaseUrl: s.cfg.AI.AllowPrivateBaseURL, Tiers: []api.AdminAiTierConfig{}}
	if err := a.require(PermAIRead); err != nil {
		return out, err
	}
	for _, tier := range []ai.Tier{ai.Strong, ai.Medium, ai.Weak} {
		def := s.cfg.AI.Defaults[tier]
		limit, ok := s.cfg.AI.DailyLimits[tier]
		if !ok {
			limit = ai.DefaultDailyLimits[tier]
		}
		cfg := api.AdminAiTierConfig{Tier: api.AiTier(tier), Configured: def.Kind != "", DailyLimit: limit}
		if cfg.Configured {
			cfg.Provider = nonEmpty(string(def.Kind))
			cfg.Model = nonEmpty(def.Model)
			if u, err := url.Parse(def.BaseURL); err == nil {
				cfg.BaseUrlHost = nonEmpty(u.Host)
			}
		}
		out.Tiers = append(out.Tiers, cfg)
	}
	return out, nil
}

func (s *Service) AIUsage(ctx context.Context, a Actor, days int) (api.AdminAiUsage, error) {
	out := api.AdminAiUsage{Days: api.AdminDays(days), Daily: []api.AdminAiUsageDay{}, TopUsers: []api.AdminAiTopUser{}}
	if err := a.require(PermAIRead); err != nil {
		return out, err
	}
	if days != 7 && days != 30 && days != 90 {
		return out, fieldError("days", "بازهٔ زمانی باید ۷، ۳۰ یا ۹۰ روز باشد.")
	}
	daily, err := s.q.AdminAIUsageDaily(ctx, int32(days))
	if err != nil {
		return out, err
	}
	for _, d := range daily {
		out.Daily = append(out.Daily, api.AdminAiUsageDay{Date: openapi.Date{Time: d.Day},
			StrongRequests: int(d.StrongRequests), MediumRequests: int(d.MediumRequests), WeakRequests: int(d.WeakRequests),
			TotalTokensIn: int(d.TokensIn), TotalTokensOut: int(d.TokensOut)})
	}
	top, err := s.q.AdminAITopUsers(ctx, sqlc.AdminAITopUsersParams{Days: int32(days), RowLimit: 10})
	for _, u := range top {
		out.TopUsers = append(out.TopUsers, api.AdminAiTopUser{UserId: u.UserID, UserName: u.UserName, UserEmail: u.UserEmail,
			Requests: int(u.Requests), TokensIn: int(u.TokensIn), TokensOut: int(u.TokensOut)})
	}
	return out, err
}

// ListMCPTokens pages through learners' MCP tokens (hcp_); secrets are never stored in plain text.
func (s *Service) ListMCPTokens(ctx context.Context, a Actor, p api.AdminListMcpTokensParams) (api.AdminMcpTokenPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminMcpTokenPage{Items: []api.AdminMcpToken{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermMCPManage); err != nil {
		return out, err
	}
	rows, err := s.q.AdminListMCPTokens(ctx, sqlc.AdminListMCPTokensParams{Q: text(p.Q), RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountMCPTokens(ctx, text(p.Q))
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, api.AdminMcpToken{Id: r.ID, UserId: r.UserID, UserName: r.UserName, UserEmail: r.UserEmail,
			Name: r.Name, Prefix: r.Prefix, Scopes: r.Scopes, CreatedAt: r.CreatedAt, LastUsedAt: r.LastUsedAt})
	}
	return out, err
}

func (s *Service) RevokeMCPToken(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermMCPManage); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		row, err := q.AdminDeleteMCPToken(ctx, id)
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionMCPTokenRevoke, "mcp_token", id.String(), map[string]any{
			"userId": row.UserID.String(), "name": row.Name, "prefix": row.Prefix})
	})
}

func (s *Service) ListAgentJobs(ctx context.Context, a Actor, p api.AdminListAgentJobsParams) (api.AdminAgentJobPage, error) {
	pg := newPage(p.Page, p.PageSize)
	out := api.AdminAgentJobPage{Items: []api.AdminAgentJob{}, Page: pg.Page, PageSize: pg.Size}
	if err := a.require(PermMCPManage); err != nil {
		return out, err
	}
	rows, err := s.q.AdminListAgentJobs(ctx, sqlc.AdminListAgentJobsParams{Status: enumText(p.Status), Kind: text(p.Kind),
		RowLimit: pg.limit(), RowOffset: pg.offset()})
	if err != nil {
		return out, err
	}
	total, err := s.q.AdminCountAgentJobs(ctx, sqlc.AdminCountAgentJobsParams{Status: enumText(p.Status), Kind: text(p.Kind)})
	out.Total = int(total)
	for _, r := range rows {
		out.Items = append(out.Items, api.AdminAgentJob{Id: r.ID, UserId: r.UserID, UserEmail: r.UserEmail,
			ProjectId: uuidPtr(r.ProjectID), Tier: api.AiTier(r.Tier), Kind: r.Kind, Title: r.Title,
			Status: api.AdminAgentJobStatus(r.Status), CreatedAt: r.CreatedAt, ClaimedAt: r.ClaimedAt})
	}
	return out, err
}

func (s *Service) ExpireAgentJob(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermMCPManage); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		userID, err := q.AdminExpireAgentJob(ctx, id)
		if errors.Is(err, pgx.ErrNoRows) {
			if exists, err := q.AdminAgentJobExists(ctx, id); err != nil {
				return err
			} else if exists {
				return errJobState
			}
			return errNotFound
		}
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionAgentJobExpire, "agent_job", id.String(), map[string]any{"userId": userID.String()})
	})
}
