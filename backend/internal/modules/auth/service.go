// Package auth handles accounts and cookie sessions.
package auth

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/mail"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/mahtifarahani/hanichi/backend/internal/db/sqlc"
)

var (
	ErrEmailTaken         = errors.New("email already registered")
	ErrInvalidCredentials = errors.New("invalid email or password")
	ErrInvalidEmail       = errors.New("invalid email")
	ErrNoSession          = errors.New("no session")
	// ErrRateLimited means too many failed sign-ins for this email or client IP.
	ErrRateLimited = errors.New("too many login attempts")
	// ErrAccountSuspended is returned only after the password was verified.
	ErrAccountSuspended = errors.New("account suspended")
)

// Login throttling: failures are counted per email and per client IP in a fixed window;
// reaching the limit blocks that key for one window. A successful sign-in clears the email counter.
// The IP limit is higher because several people may share one address (office, school, NAT).
const (
	loginWindow          = 15 * time.Minute
	maxEmailLoginFailure = 10
	maxIPLoginFailure    = 50
)

// Roles, in rank order.
const (
	RoleUser       = "user"
	RoleModerator  = "moderator"
	RoleAdmin      = "admin"
	RoleSuperAdmin = "super_admin"
)

type User struct {
	ID        uuid.UUID
	Email     string
	Name      string
	CreatedAt time.Time
	// OnboardedAt is nil until the learner profile is first saved.
	OnboardedAt *time.Time
	AvatarKey   *string
	// Role is user, moderator, admin or super_admin.
	Role string
}

type Service struct {
	q   *sqlc.Queries
	ttl time.Duration
	// dummyHash keeps login timing similar for unknown emails.
	dummyHash string
}

func NewService(q *sqlc.Queries, ttl time.Duration) (*Service, error) {
	h, err := hashPassword("timing-equaliser")
	if err != nil {
		return nil, err
	}
	return &Service{q: q, ttl: ttl, dummyHash: h}, nil
}

func normalizeEmail(email string) (string, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return "", ErrInvalidEmail
	}
	return email, nil
}

// Register creates the account and returns a new session token.
func (s *Service) Register(ctx context.Context, email, name, password string) (User, string, error) {
	email, err := normalizeEmail(email)
	if err != nil {
		return User{}, "", err
	}
	hash, err := hashPassword(password)
	if err != nil {
		return User{}, "", err
	}
	row, err := s.q.CreateUser(ctx, sqlc.CreateUserParams{
		Email:        email,
		Name:         strings.TrimSpace(name),
		PasswordHash: hash,
	})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return User{}, "", ErrEmailTaken
		}
		return User{}, "", err
	}
	u := User{ID: row.ID, Email: row.Email, Name: row.Name, CreatedAt: row.CreatedAt, OnboardedAt: row.OnboardedAt, Role: row.Role}
	token, err := s.startSession(ctx, u.ID)
	if err == nil {
		s.stampLogin(ctx, u.ID)
	}
	return u, token, err
}

// Login verifies credentials and returns a new session token. The client IP and User-Agent come
// from the request context (see Middleware). It returns ErrRateLimited while the email or the IP is
// blocked, and ErrAccountSuspended for a suspended account with the correct password.
func (s *Service) Login(ctx context.Context, email, password string) (User, string, error) {
	ip, _ := ClientInfo(ctx)
	email, err := normalizeEmail(email)
	if err != nil {
		if err := s.recordLoginFailure(ctx, "", ip); err != nil {
			return User{}, "", err
		}
		return User{}, "", ErrInvalidCredentials
	}
	emailKey := loginEmailKey(email)
	keys := []string{emailKey}
	if ip != "" {
		keys = append(keys, loginIPKey(ip))
	}
	if _, err := s.q.GetLoginBlock(ctx, keys); err == nil {
		return User{}, "", ErrRateLimited
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return User{}, "", err
	}

	row, err := s.q.GetUserByEmail(ctx, email)
	if errors.Is(err, pgx.ErrNoRows) {
		_, _ = verifyPassword(password, s.dummyHash)
		if err := s.recordLoginFailure(ctx, emailKey, ip); err != nil {
			return User{}, "", err
		}
		return User{}, "", ErrInvalidCredentials
	}
	if err != nil {
		return User{}, "", err
	}
	ok, err := verifyPassword(password, row.PasswordHash)
	if err != nil {
		return User{}, "", err
	}
	if !ok {
		if err := s.recordLoginFailure(ctx, emailKey, ip); err != nil {
			return User{}, "", err
		}
		return User{}, "", ErrInvalidCredentials
	}
	if err := s.q.ClearLoginAttempts(ctx, emailKey); err != nil {
		return User{}, "", err
	}
	if row.SuspendedAt != nil {
		return User{}, "", ErrAccountSuspended
	}
	u := User{ID: row.ID, Email: row.Email, Name: row.Name, CreatedAt: row.CreatedAt, OnboardedAt: row.OnboardedAt, AvatarKey: nullableAvatar(row.AvatarKey), Role: row.Role}
	token, err := s.startSession(ctx, u.ID)
	if err == nil {
		s.stampLogin(ctx, u.ID)
	}
	return u, token, err
}

// recordLoginFailure counts a failed attempt against the email key (if any) and the client IP (if known).
func (s *Service) recordLoginFailure(ctx context.Context, emailKey, ip string) error {
	if emailKey != "" {
		if _, err := s.q.RecordLoginFailure(ctx, sqlc.RecordLoginFailureParams{
			Key: emailKey, MaxAttempts: maxEmailLoginFailure, WindowSeconds: int32(loginWindow / time.Second),
		}); err != nil {
			return err
		}
	}
	if ip != "" {
		if _, err := s.q.RecordLoginFailure(ctx, sqlc.RecordLoginFailureParams{
			Key: loginIPKey(ip), MaxAttempts: maxIPLoginFailure, WindowSeconds: int32(loginWindow / time.Second),
		}); err != nil {
			return err
		}
	}
	return nil
}

// loginEmailKey hashes the email so the throttle table holds no addresses.
func loginEmailKey(email string) string {
	sum := sha256.Sum256([]byte(email))
	return "email:" + hex.EncodeToString(sum[:])
}

func loginIPKey(ip string) string { return "ip:" + ip }

// stampLogin records the sign-in time; a failure only loses a statistic.
func (s *Service) stampLogin(ctx context.Context, userID uuid.UUID) {
	_ = s.q.UpdateUserLastLogin(ctx, userID)
}

func (s *Service) Logout(ctx context.Context, token string) error {
	if token == "" {
		return nil
	}
	return s.q.DeleteSession(ctx, hashToken(token))
}

// UserByToken resolves a session token. Sessions of suspended accounts do not resolve.
func (s *Service) UserByToken(ctx context.Context, token string) (User, error) {
	u, _, err := s.sessionByToken(ctx, token)
	return u, err
}

// session is the resolved session behind a request.
type session struct {
	id         uuid.UUID
	lastSeenAt *time.Time
}

func (s *Service) sessionByToken(ctx context.Context, token string) (User, session, error) {
	row, err := s.q.GetSessionUser(ctx, hashToken(token))
	if errors.Is(err, pgx.ErrNoRows) {
		return User{}, session{}, ErrNoSession
	}
	if err != nil {
		return User{}, session{}, err
	}
	u := User{ID: row.ID, Email: row.Email, Name: row.Name, CreatedAt: row.CreatedAt, OnboardedAt: row.OnboardedAt, AvatarKey: nullableAvatar(row.AvatarKey), Role: row.Role}
	return u, session{id: row.SessionID, lastSeenAt: row.LastSeenAt}, nil
}

// touchInterval matches TouchSessionLastSeen: last_seen_at is written at most this often.
const touchInterval = 5 * time.Minute

// touchSession refreshes last_seen_at when it is older than touchInterval. Errors are ignored.
func (s *Service) touchSession(ctx context.Context, token string, sess session) {
	if sess.lastSeenAt != nil && time.Since(*sess.lastSeenAt) < touchInterval {
		return
	}
	_ = s.q.TouchSessionLastSeen(ctx, hashToken(token))
}

// DeleteExpiredSessions removes expired sessions and stale login throttle counters.
func (s *Service) DeleteExpiredSessions(ctx context.Context) error {
	if err := s.q.DeleteExpiredSessions(ctx); err != nil {
		return err
	}
	return s.q.DeleteStaleLoginAttempts(ctx)
}

func (s *Service) startSession(ctx context.Context, userID uuid.UUID) (string, error) {
	raw, hash, err := newToken()
	if err != nil {
		return "", err
	}
	ip, userAgent := ClientInfo(ctx)
	err = s.q.CreateSession(ctx, sqlc.CreateSessionParams{
		TokenHash: hash,
		UserID:    userID,
		ExpiresAt: time.Now().Add(s.ttl),
		Ip:        ip,
		UserAgent: userAgent,
	})
	return raw, err
}

func nullableAvatar(key pgtype.Text) *string {
	if !key.Valid {
		return nil
	}
	return &key.String
}
