package server

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers"
	oapimw "github.com/oapi-codegen/nethttp-middleware"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

func apiValidationError(_ context.Context, err error, w http.ResponseWriter, _ *http.Request, opts oapimw.ErrorHandlerOpts) {
	status, message := opts.StatusCode, err.Error()
	if errors.Is(err, routers.ErrMethodNotAllowed) {
		status = http.StatusMethodNotAllowed
	}
	var fields map[string]string
	if status == http.StatusBadRequest {
		message, _, _ = strings.Cut(message, "\n")
		fields = validationFields(err)
		if opts.MatchedRoute != nil {
			operation := opts.MatchedRoute.Route.Operation
			switch operation.OperationID {
			case "updateMyPublicProfile":
				message = "اطلاعات نمایه معتبر نیست."
			case "createTeam", "updateTeam":
				message = "اطلاعات تیم معتبر نیست."
			default:
				for _, tag := range operation.Tags {
					if tag == "groups" {
						message = "درخواست گروه معتبر نیست."
						break
					}
					if tag == "admin" {
						message = "اطلاعات واردشده معتبر نیست."
						break
					}
				}
			}
		}
	}
	body := api.Error{Code: "invalid_request", Message: message}
	if len(fields) > 0 {
		body.Fields = &fields
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// validationFields maps each failing request field (a query/path parameter name, or a body
// property's JSON pointer joined with ".") to a Persian message, for form error highlighting.
func validationFields(err error) map[string]string {
	fields := map[string]string{}
	var reqErr *openapi3filter.RequestError
	paramName := ""
	if errors.As(err, &reqErr) && reqErr.Parameter != nil {
		paramName = reqErr.Parameter.Name
	}
	var schemaErrs []*openapi3.SchemaError
	var multi openapi3.MultiError
	if errors.As(err, &multi) {
		for _, e := range multi {
			var se *openapi3.SchemaError
			if errors.As(e, &se) {
				schemaErrs = append(schemaErrs, se)
			}
		}
	} else {
		var se *openapi3.SchemaError
		if errors.As(err, &se) {
			schemaErrs = append(schemaErrs, se)
		}
	}
	for _, se := range schemaErrs {
		name := strings.Join(se.JSONPointer(), ".")
		if paramName != "" {
			name = strings.Trim(paramName+"."+name, ".")
		}
		if name != "" {
			fields[name] = schemaMessage(se.SchemaField)
		}
	}
	if paramName != "" && len(fields) == 0 {
		fields[paramName] = schemaMessage("")
	}
	return fields
}

func schemaMessage(field string) string {
	switch field {
	case "required":
		return "این فیلد الزامی است."
	case "minLength", "minItems":
		return "این فیلد کوتاه‌تر از حد مجاز است."
	case "maxLength", "maxItems":
		return "این فیلد بلندتر از حد مجاز است."
	case "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum":
		return "این عدد خارج از بازهٔ مجاز است."
	case "enum":
		return "مقدار انتخاب‌شده معتبر نیست."
	case "format", "pattern":
		return "قالب این فیلد معتبر نیست."
	case "type":
		return "نوع مقدار این فیلد معتبر نیست."
	case "uniqueItems":
		return "مقدارهای تکراری مجاز نیست."
	case "additionalProperties":
		return "این فیلد پشتیبانی نمی‌شود."
	default:
		return "مقدار این فیلد معتبر نیست."
	}
}
