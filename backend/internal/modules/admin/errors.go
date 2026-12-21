package admin

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

// Error is a client error with a stable code and a Persian message.
type Error struct {
	Status  int
	Code    string
	Message string
	Fields  map[string]string
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

// ToolMessage is what the admin MCP server shows the model.
func (e *Error) ToolMessage() string { return e.Message }

func newError(status int, code, message string) *Error {
	return &Error{Status: status, Code: code, Message: message}
}

func fieldError(field, message string) *Error {
	return &Error{Status: http.StatusBadRequest, Code: "invalid_request", Message: message,
		Fields: map[string]string{field: message}}
}

var (
	errUnauthorized    = newError(http.StatusUnauthorized, "unauthorized", "ابتدا وارد شوید.")
	errForbidden       = newError(http.StatusForbidden, "forbidden", "دسترسی ندارید.")
	errInsufficient    = newError(http.StatusForbidden, "insufficient_rank", "نمی‌توانید روی حساب هم‌رتبه یا بالاتر از خود این کار را انجام دهید.")
	errSelfAction      = newError(http.StatusConflict, "self_action", "این کار را نمی‌توانید روی حساب خودتان انجام دهید.")
	errLastSuperAdmin  = newError(http.StatusConflict, "last_super_admin", "سامانه باید دست‌کم یک مدیر ارشد فعال داشته باشد.")
	errLastOwner       = newError(http.StatusConflict, "last_owner", "گروه باید دست‌کم یک مالک داشته باشد.")
	errUserNotFound    = newError(http.StatusNotFound, "not_found", "کاربر پیدا نشد.")
	errNotFound        = newError(http.StatusNotFound, "not_found", "مورد درخواستی پیدا نشد.")
	errAlreadySuspend  = newError(http.StatusConflict, "already_suspended", "این حساب از قبل معلق است.")
	errNotSuspended    = newError(http.StatusConflict, "not_suspended", "این حساب معلق نیست.")
	errSourceNotFailed = newError(http.StatusConflict, "not_failed", "فقط منبع ناموفق را می‌توان دوباره پردازش کرد.")
	errHandleTaken     = fieldError("handle", "این شناسه قبلاً استفاده شده است.")
	errJobState        = newError(http.StatusConflict, "invalid_state", "این کار در وضعیت فعلی ممکن نیست.")
)

// mapDBError turns the constraint errors the admin flows expect into client errors.
func mapDBError(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return errNotFound
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch {
		case pgErr.Code == "23514" && pgErr.Message == "last_super_admin":
			return errLastSuperAdmin
		case pgErr.Code == "23514" && pgErr.Message == "last_owner":
			return errLastOwner
		case pgErr.Code == "23505" && pgErr.ConstraintName == "users_handle_lower_idx":
			return errHandleTaken
		case pgErr.Code == "23514" && pgErr.ConstraintName == "users_shared_profile_has_handle":
			return fieldError("handle", "نمایهٔ عمومی بدون شناسه ممکن نیست.")
		}
	}
	return err
}

// errorResponse writes an *Error as the api.Error JSON body. It implements every admin
// operation's response interface (see responses.go), so a handler can `return fail(err)`.
type errorResponse struct{ err *Error }

func (r errorResponse) write(w http.ResponseWriter) error {
	body := api.Error{Code: r.err.Code, Message: r.err.Message}
	if len(r.err.Fields) > 0 {
		fields := r.err.Fields
		body.Fields = &fields
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(r.err.Status)
	return json.NewEncoder(w).Encode(body)
}

// fail returns err as a response when it is a client error, or as an error (500, logged) otherwise.
func fail(err error) (errorResponse, error) {
	var e *Error
	if errors.As(mapDBError(err), &e) {
		return errorResponse{e}, nil
	}
	return errorResponse{}, err
}
