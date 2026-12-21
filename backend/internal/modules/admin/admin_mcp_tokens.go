package admin

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"net/http"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/auth"
)

const (
	adminTokenPrefix  = "hca_"
	maxAdminTokens    = 10
	maxAdminSecretLen = 128
)

var errAdminTokenLimit = newError(http.StatusConflict, "token_limit", "حداکثر ۱۰ توکن فعال می‌توانید داشته باشید.")

func panelToken(r sqlc.ListAdminMCPTokensByUserRow) api.AdminPanelMcpToken {
	scopes := make([]api.AdminMcpScope, 0, len(r.Scopes))
	for _, s := range r.Scopes {
		scopes = append(scopes, api.AdminMcpScope(s))
	}
	return api.AdminPanelMcpToken{Id: r.ID, UserId: r.UserID, UserName: r.UserName, UserEmail: r.UserEmail, Name: r.Name,
		Prefix: r.Prefix, Scopes: scopes, CreatedAt: r.CreatedAt, LastUsedAt: r.LastUsedAt}
}

// ListPanelTokens lists the caller's admin MCP tokens; a super admin sees every staff token.
func (s *Service) ListPanelTokens(ctx context.Context, a Actor) (api.AdminPanelMcpTokenList, error) {
	out := api.AdminPanelMcpTokenList{McpUrl: s.mcpURL, Items: []api.AdminPanelMcpToken{}}
	if err := a.require(PermOverviewRead); err != nil {
		return out, err
	}
	if a.Role == auth.RoleSuperAdmin {
		rows, err := s.q.ListAllAdminMCPTokens(ctx)
		for _, r := range rows {
			out.Items = append(out.Items, panelToken(sqlc.ListAdminMCPTokensByUserRow(r)))
		}
		return out, err
	}
	rows, err := s.q.ListAdminMCPTokensByUser(ctx, a.ID)
	for _, r := range rows {
		out.Items = append(out.Items, panelToken(r))
	}
	return out, err
}

// CreatePanelToken issues an hca_ token for the caller. The raw secret is returned only here.
func (s *Service) CreatePanelToken(ctx context.Context, a Actor, in api.AdminPanelMcpTokenCreate) (api.AdminPanelMcpTokenCreated, error) {
	if err := a.require(PermOverviewRead); err != nil {
		return api.AdminPanelMcpTokenCreated{}, err
	}
	name := strings.TrimSpace(in.Name)
	if name == "" || utf8.RuneCountInString(name) > 60 || strings.ContainsRune(name, 0) {
		return api.AdminPanelMcpTokenCreated{}, fieldError("name", "نام توکن باید بین ۱ تا ۶۰ نویسه باشد.")
	}
	if len(in.Scopes) == 0 || len(in.Scopes) > 4 {
		return api.AdminPanelMcpTokenCreated{}, fieldError("scopes", "دست‌کم یک دسترسی برای توکن انتخاب کنید.")
	}
	scopes := make([]string, 0, len(in.Scopes))
	for _, scope := range in.Scopes {
		if !scope.Valid() || slices.Contains(scopes, string(scope)) {
			return api.AdminPanelMcpTokenCreated{}, fieldError("scopes", "دسترسی‌های توکن معتبر نیستند.")
		}
		scopes = append(scopes, string(scope))
	}
	var raw [32]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return api.AdminPanelMcpTokenCreated{}, err
	}
	secret := adminTokenPrefix + base64.RawURLEncoding.EncodeToString(raw[:])
	hash := sha256.Sum256([]byte(secret))
	var out api.AdminPanelMcpTokenCreated
	err := s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		if _, err := q.AdminLockUser(ctx, a.ID); err != nil {
			return err
		}
		count, err := q.CountAdminMCPTokensByUser(ctx, a.ID)
		if err != nil {
			return err
		}
		if count >= maxAdminTokens {
			return errAdminTokenLimit
		}
		row, err := q.InsertAdminMCPToken(ctx, sqlc.InsertAdminMCPTokenParams{UserID: a.ID, Name: name,
			Prefix: secret[:8], SecretHash: hash[:], Scopes: scopes})
		if err != nil {
			return err
		}
		if err := writeAudit(ctx, q, a, actionAdminTokenCreate, "admin_mcp_token", row.ID.String(), map[string]any{
			"name": name, "prefix": secret[:8], "scopes": scopes}); err != nil {
			return err
		}
		user, err := q.AdminGetUser(ctx, a.ID)
		if err != nil {
			return err
		}
		out = api.AdminPanelMcpTokenCreated{Secret: secret, McpUrl: s.mcpURL, Token: api.AdminPanelMcpToken{
			Id: row.ID, UserId: a.ID, UserName: user.Name, UserEmail: user.Email, Name: name, Prefix: secret[:8],
			Scopes: in.Scopes, CreatedAt: row.CreatedAt}}
		return nil
	})
	return out, err
}

// RevokePanelToken deletes an admin MCP token: one's own, or anyone's for a super admin.
func (s *Service) RevokePanelToken(ctx context.Context, a Actor, id uuid.UUID) error {
	if err := a.require(PermOverviewRead); err != nil {
		return err
	}
	return s.inTx(ctx, func(q *sqlc.Queries, _ pgx.Tx) error {
		var row sqlc.DeleteAdminMCPTokenRow
		var err error
		if a.Role == auth.RoleSuperAdmin {
			row, err = q.DeleteAdminMCPToken(ctx, id)
		} else {
			var own sqlc.DeleteAdminMCPTokenByUserRow
			own, err = q.DeleteAdminMCPTokenByUser(ctx, sqlc.DeleteAdminMCPTokenByUserParams{ID: id, UserID: a.ID})
			row = sqlc.DeleteAdminMCPTokenRow(own)
		}
		if errors.Is(err, pgx.ErrNoRows) {
			return errNotFound
		}
		if err != nil {
			return err
		}
		return writeAudit(ctx, q, a, actionAdminTokenRevoke, "admin_mcp_token", id.String(), map[string]any{
			"ownerId": row.UserID.String(), "name": row.Name, "prefix": row.Prefix})
	})
}

// adminTokenAuth is an authenticated admin MCP token and its owner's live role.
type adminTokenAuth struct {
	sqlc.FindAdminMCPTokenRow
}

var errAdminRateLimit = errors.New("admin mcp: rate limited")

// authenticateToken resolves an hca_ bearer secret. Learner hcp_ tokens and anything else are unknown.
func (s *Service) authenticateToken(ctx context.Context, secret string) (adminTokenAuth, error) {
	if !strings.HasPrefix(secret, adminTokenPrefix) || len(secret) > maxAdminSecretLen {
		return adminTokenAuth{}, pgx.ErrNoRows
	}
	hash := sha256.Sum256([]byte(secret))
	token, err := s.q.FindAdminMCPToken(ctx, hash[:])
	if err != nil {
		return adminTokenAuth{}, err
	}
	updated, err := s.q.TouchAdminMCPToken(ctx, token.ID)
	if err != nil {
		return adminTokenAuth{}, err
	}
	if updated == 0 {
		return adminTokenAuth{}, errAdminRateLimit
	}
	return adminTokenAuth{token}, nil
}
