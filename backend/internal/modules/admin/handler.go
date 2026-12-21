package admin

import (
	"context"
	"net/http"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
)

// AdminHandler implements the admin operations of api.StrictServerInterface. Gate has already
// rejected anonymous callers and learners; every handler resolves the actor again and the
// service checks the operation's permission.
type AdminHandler struct{ svc *Service }

func NewHandler(svc *Service) *AdminHandler { return &AdminHandler{svc: svc} }

var errBodyRequired = newError(http.StatusBadRequest, "invalid_request", "بدنهٔ درخواست لازم است.")

// call resolves the actor and runs fn.
func call[T any](ctx context.Context, fn func(Actor) (T, error)) (T, error) {
	a, err := actorFromContext(ctx)
	if err != nil {
		var zero T
		return zero, err
	}
	return fn(a)
}

func do(ctx context.Context, fn func(Actor) error) error {
	_, err := call(ctx, func(a Actor) (struct{}, error) { return struct{}{}, fn(a) })
	return err
}

func (h *AdminHandler) AdminGetMe(ctx context.Context, _ api.AdminGetMeRequestObject) (api.AdminGetMeResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminMe, error) { return h.svc.Me(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetMe200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetOverview(ctx context.Context, _ api.AdminGetOverviewRequestObject) (api.AdminGetOverviewResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminOverview, error) { return h.svc.Overview(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetOverview200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetOverviewTimeseries(ctx context.Context, req api.AdminGetOverviewTimeseriesRequestObject) (api.AdminGetOverviewTimeseriesResponseObject, error) {
	days := 30
	if req.Params.Days != nil {
		days = int(*req.Params.Days)
	}
	out, err := call(ctx, func(a Actor) (api.AdminTimeseries, error) {
		return h.svc.Timeseries(ctx, a, req.Params.Metric, days)
	})
	if err != nil {
		return fail(err)
	}
	return api.AdminGetOverviewTimeseries200JSONResponse(out), nil
}

// --- users ---

func (h *AdminHandler) AdminListUsers(ctx context.Context, req api.AdminListUsersRequestObject) (api.AdminListUsersResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminUserPage, error) { return h.svc.ListUsers(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListUsers200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetUser(ctx context.Context, req api.AdminGetUserRequestObject) (api.AdminGetUserResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminUserDetail, error) { return h.svc.GetUser(ctx, a, req.UserId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetUser200JSONResponse(out), nil
}

func (h *AdminHandler) AdminUpdateUser(ctx context.Context, req api.AdminUpdateUserRequestObject) (api.AdminUpdateUserResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminUserDetail, error) { return h.svc.UpdateUser(ctx, a, req.UserId, *req.Body) })
	if err != nil {
		return fail(err)
	}
	return api.AdminUpdateUser200JSONResponse(out), nil
}

func (h *AdminHandler) AdminSetUserRole(ctx context.Context, req api.AdminSetUserRoleRequestObject) (api.AdminSetUserRoleResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminUserDetail, error) {
		return h.svc.SetUserRole(ctx, a, req.UserId, req.Body.Role)
	})
	if err != nil {
		return fail(err)
	}
	return api.AdminSetUserRole200JSONResponse(out), nil
}

func (h *AdminHandler) AdminSuspendUser(ctx context.Context, req api.AdminSuspendUserRequestObject) (api.AdminSuspendUserResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminUserDetail, error) { return h.svc.SuspendUser(ctx, a, req.UserId, *req.Body) })
	if err != nil {
		return fail(err)
	}
	return api.AdminSuspendUser200JSONResponse(out), nil
}

func (h *AdminHandler) AdminUnsuspendUser(ctx context.Context, req api.AdminUnsuspendUserRequestObject) (api.AdminUnsuspendUserResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminUserDetail, error) { return h.svc.UnsuspendUser(ctx, a, req.UserId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminUnsuspendUser200JSONResponse(out), nil
}

func (h *AdminHandler) AdminListUserSessions(ctx context.Context, req api.AdminListUserSessionsRequestObject) (api.AdminListUserSessionsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminSessionList, error) { return h.svc.ListUserSessions(ctx, a, req.UserId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListUserSessions200JSONResponse(out), nil
}

func (h *AdminHandler) AdminRevokeUserSession(ctx context.Context, req api.AdminRevokeUserSessionRequestObject) (api.AdminRevokeUserSessionResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.RevokeUserSessions(ctx, a, req.UserId, &req.SessionId) }); err != nil {
		return fail(err)
	}
	return api.AdminRevokeUserSession204Response{}, nil
}

func (h *AdminHandler) AdminRevokeUserSessions(ctx context.Context, req api.AdminRevokeUserSessionsRequestObject) (api.AdminRevokeUserSessionsResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.RevokeUserSessions(ctx, a, req.UserId, nil) }); err != nil {
		return fail(err)
	}
	return api.AdminRevokeUserSessions204Response{}, nil
}

func (h *AdminHandler) AdminListUserProjects(ctx context.Context, req api.AdminListUserProjectsRequestObject) (api.AdminListUserProjectsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminUserProjectList, error) { return h.svc.ListUserProjects(ctx, a, req.UserId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListUserProjects200JSONResponse(out), nil
}

func (h *AdminHandler) AdminDeleteUser(ctx context.Context, req api.AdminDeleteUserRequestObject) (api.AdminDeleteUserResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	if err := do(ctx, func(a Actor) error { return h.svc.DeleteUser(ctx, a, req.UserId, req.Body.ConfirmEmail) }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteUser204Response{}, nil
}

// --- projects & sources ---

func (h *AdminHandler) AdminListProjects(ctx context.Context, req api.AdminListProjectsRequestObject) (api.AdminListProjectsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminProjectPage, error) { return h.svc.ListProjects(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListProjects200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetProject(ctx context.Context, req api.AdminGetProjectRequestObject) (api.AdminGetProjectResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminProjectDetail, error) { return h.svc.GetProject(ctx, a, req.ProjectId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetProject200JSONResponse(out), nil
}

func (h *AdminHandler) AdminDeleteProject(ctx context.Context, req api.AdminDeleteProjectRequestObject) (api.AdminDeleteProjectResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.DeleteProject(ctx, a, req.ProjectId) }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteProject204Response{}, nil
}

func (h *AdminHandler) AdminListSources(ctx context.Context, req api.AdminListSourcesRequestObject) (api.AdminListSourcesResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminSourcePage, error) { return h.svc.ListSources(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListSources200JSONResponse(out), nil
}

func (h *AdminHandler) AdminRetrySource(ctx context.Context, req api.AdminRetrySourceRequestObject) (api.AdminRetrySourceResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminSourceItem, error) { return h.svc.RetrySource(ctx, a, req.SourceId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminRetrySource200JSONResponse(out), nil
}

// --- groups ---

func (h *AdminHandler) AdminListGroups(ctx context.Context, req api.AdminListGroupsRequestObject) (api.AdminListGroupsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminGroupPage, error) { return h.svc.ListGroups(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListGroups200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetGroup(ctx context.Context, req api.AdminGetGroupRequestObject) (api.AdminGetGroupResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminGroupDetail, error) { return h.svc.GetGroup(ctx, a, req.TeamId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetGroup200JSONResponse(out), nil
}

func (h *AdminHandler) AdminUpdateGroup(ctx context.Context, req api.AdminUpdateGroupRequestObject) (api.AdminUpdateGroupResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminGroupDetail, error) { return h.svc.UpdateGroup(ctx, a, req.TeamId, *req.Body) })
	if err != nil {
		return fail(err)
	}
	return api.AdminUpdateGroup200JSONResponse(out), nil
}

func (h *AdminHandler) AdminRegenerateGroupCode(ctx context.Context, req api.AdminRegenerateGroupCodeRequestObject) (api.AdminRegenerateGroupCodeResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminGroupCode, error) { return h.svc.RegenerateGroupCode(ctx, a, req.TeamId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminRegenerateGroupCode200JSONResponse(out), nil
}

func (h *AdminHandler) AdminDeleteGroup(ctx context.Context, req api.AdminDeleteGroupRequestObject) (api.AdminDeleteGroupResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.DeleteGroup(ctx, a, req.TeamId) }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteGroup204Response{}, nil
}

func (h *AdminHandler) AdminRemoveGroupMember(ctx context.Context, req api.AdminRemoveGroupMemberRequestObject) (api.AdminRemoveGroupMemberResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.RemoveGroupMember(ctx, a, req.TeamId, req.UserId) }); err != nil {
		return fail(err)
	}
	return api.AdminRemoveGroupMember204Response{}, nil
}

func (h *AdminHandler) AdminTransferGroupOwner(ctx context.Context, req api.AdminTransferGroupOwnerRequestObject) (api.AdminTransferGroupOwnerResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminGroupDetail, error) {
		return h.svc.TransferGroupOwner(ctx, a, req.TeamId, req.Body.UserId)
	})
	if err != nil {
		return fail(err)
	}
	return api.AdminTransferGroupOwner200JSONResponse(out), nil
}

func (h *AdminHandler) AdminListGroupReviews(ctx context.Context, req api.AdminListGroupReviewsRequestObject) (api.AdminListGroupReviewsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminGroupReviewList, error) { return h.svc.ListGroupReviews(ctx, a, req.TeamId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListGroupReviews200JSONResponse(out), nil
}

func (h *AdminHandler) AdminDeleteGroupReview(ctx context.Context, req api.AdminDeleteGroupReviewRequestObject) (api.AdminDeleteGroupReviewResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.DeleteGroupReview(ctx, a, req.TeamId, req.UserId) }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteGroupReview204Response{}, nil
}

// --- comments ---

func (h *AdminHandler) AdminListComments(ctx context.Context, req api.AdminListCommentsRequestObject) (api.AdminListCommentsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminCommentPage, error) { return h.svc.ListComments(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListComments200JSONResponse(out), nil
}

func (h *AdminHandler) AdminDeleteComment(ctx context.Context, req api.AdminDeleteCommentRequestObject) (api.AdminDeleteCommentResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.DeleteComment(ctx, a, req.CommentId) }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteComment204Response{}, nil
}

func (h *AdminHandler) AdminRestoreComment(ctx context.Context, req api.AdminRestoreCommentRequestObject) (api.AdminRestoreCommentResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminCommentItem, error) { return h.svc.RestoreComment(ctx, a, req.CommentId) })
	if err != nil {
		return fail(err)
	}
	return api.AdminRestoreComment200JSONResponse(out), nil
}

// --- AI, MCP & agent jobs ---

func (h *AdminHandler) AdminGetAiConfig(ctx context.Context, _ api.AdminGetAiConfigRequestObject) (api.AdminGetAiConfigResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminAiConfig, error) { return h.svc.AIConfig(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetAiConfig200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetAiUsage(ctx context.Context, req api.AdminGetAiUsageRequestObject) (api.AdminGetAiUsageResponseObject, error) {
	days := 30
	if req.Params.Days != nil {
		days = int(*req.Params.Days)
	}
	out, err := call(ctx, func(a Actor) (api.AdminAiUsage, error) { return h.svc.AIUsage(ctx, a, days) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetAiUsage200JSONResponse(out), nil
}

func (h *AdminHandler) AdminListMcpTokens(ctx context.Context, req api.AdminListMcpTokensRequestObject) (api.AdminListMcpTokensResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminMcpTokenPage, error) { return h.svc.ListMCPTokens(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListMcpTokens200JSONResponse(out), nil
}

func (h *AdminHandler) AdminRevokeMcpToken(ctx context.Context, req api.AdminRevokeMcpTokenRequestObject) (api.AdminRevokeMcpTokenResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.RevokeMCPToken(ctx, a, req.TokenId) }); err != nil {
		return fail(err)
	}
	return api.AdminRevokeMcpToken204Response{}, nil
}

func (h *AdminHandler) AdminListAgentJobs(ctx context.Context, req api.AdminListAgentJobsRequestObject) (api.AdminListAgentJobsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminAgentJobPage, error) { return h.svc.ListAgentJobs(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListAgentJobs200JSONResponse(out), nil
}

func (h *AdminHandler) AdminExpireAgentJob(ctx context.Context, req api.AdminExpireAgentJobRequestObject) (api.AdminExpireAgentJobResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.ExpireAgentJob(ctx, a, req.JobId) }); err != nil {
		return fail(err)
	}
	return api.AdminExpireAgentJob204Response{}, nil
}

// --- River jobs & queues ---

func (h *AdminHandler) AdminGetJobStats(ctx context.Context, _ api.AdminGetJobStatsRequestObject) (api.AdminGetJobStatsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminJobStats, error) { return h.svc.JobStats(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetJobStats200JSONResponse(out), nil
}

func (h *AdminHandler) AdminListJobs(ctx context.Context, req api.AdminListJobsRequestObject) (api.AdminListJobsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminJobList, error) { return h.svc.ListJobs(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListJobs200JSONResponse(out), nil
}

func (h *AdminHandler) AdminRetryJob(ctx context.Context, req api.AdminRetryJobRequestObject) (api.AdminRetryJobResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.JobAction(ctx, a, req.JobId, "retry") }); err != nil {
		return fail(err)
	}
	return api.AdminRetryJob204Response{}, nil
}

func (h *AdminHandler) AdminCancelJob(ctx context.Context, req api.AdminCancelJobRequestObject) (api.AdminCancelJobResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.JobAction(ctx, a, req.JobId, "cancel") }); err != nil {
		return fail(err)
	}
	return api.AdminCancelJob204Response{}, nil
}

func (h *AdminHandler) AdminDeleteJob(ctx context.Context, req api.AdminDeleteJobRequestObject) (api.AdminDeleteJobResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.JobAction(ctx, a, req.JobId, "delete") }); err != nil {
		return fail(err)
	}
	return api.AdminDeleteJob204Response{}, nil
}

func (h *AdminHandler) AdminListQueues(ctx context.Context, _ api.AdminListQueuesRequestObject) (api.AdminListQueuesResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminQueueList, error) { return h.svc.ListQueues(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListQueues200JSONResponse(out), nil
}

func (h *AdminHandler) AdminPauseQueue(ctx context.Context, req api.AdminPauseQueueRequestObject) (api.AdminPauseQueueResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.QueueAction(ctx, a, req.Name, "pause") }); err != nil {
		return fail(err)
	}
	return api.AdminPauseQueue204Response{}, nil
}

func (h *AdminHandler) AdminResumeQueue(ctx context.Context, req api.AdminResumeQueueRequestObject) (api.AdminResumeQueueResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.QueueAction(ctx, a, req.Name, "resume") }); err != nil {
		return fail(err)
	}
	return api.AdminResumeQueue204Response{}, nil
}

// --- announcements, audit logs, system ---

func (h *AdminHandler) AdminListAnnouncements(ctx context.Context, req api.AdminListAnnouncementsRequestObject) (api.AdminListAnnouncementsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminAnnouncementPage, error) { return h.svc.ListAnnouncements(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListAnnouncements200JSONResponse(out), nil
}

func (h *AdminHandler) AdminCreateAnnouncement(ctx context.Context, req api.AdminCreateAnnouncementRequestObject) (api.AdminCreateAnnouncementResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminAnnouncementItem, error) { return h.svc.SendAnnouncement(ctx, a, *req.Body) })
	if err != nil {
		return fail(err)
	}
	return api.AdminCreateAnnouncement201JSONResponse(out), nil
}

func (h *AdminHandler) AdminListAuditLogs(ctx context.Context, req api.AdminListAuditLogsRequestObject) (api.AdminListAuditLogsResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminAuditLogList, error) { return h.svc.ListAuditLogs(ctx, a, req.Params) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListAuditLogs200JSONResponse(out), nil
}

func (h *AdminHandler) AdminGetSystemHealth(ctx context.Context, _ api.AdminGetSystemHealthRequestObject) (api.AdminGetSystemHealthResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminSystemHealth, error) { return h.svc.SystemHealth(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminGetSystemHealth200JSONResponse(out), nil
}

// --- admin panel MCP tokens ---

func (h *AdminHandler) AdminListPanelMcpTokens(ctx context.Context, _ api.AdminListPanelMcpTokensRequestObject) (api.AdminListPanelMcpTokensResponseObject, error) {
	out, err := call(ctx, func(a Actor) (api.AdminPanelMcpTokenList, error) { return h.svc.ListPanelTokens(ctx, a) })
	if err != nil {
		return fail(err)
	}
	return api.AdminListPanelMcpTokens200JSONResponse(out), nil
}

func (h *AdminHandler) AdminCreatePanelMcpToken(ctx context.Context, req api.AdminCreatePanelMcpTokenRequestObject) (api.AdminCreatePanelMcpTokenResponseObject, error) {
	if req.Body == nil {
		return fail(errBodyRequired)
	}
	out, err := call(ctx, func(a Actor) (api.AdminPanelMcpTokenCreated, error) { return h.svc.CreatePanelToken(ctx, a, *req.Body) })
	if err != nil {
		return fail(err)
	}
	return api.AdminCreatePanelMcpToken201JSONResponse(out), nil
}

func (h *AdminHandler) AdminRevokePanelMcpToken(ctx context.Context, req api.AdminRevokePanelMcpTokenRequestObject) (api.AdminRevokePanelMcpTokenResponseObject, error) {
	if err := do(ctx, func(a Actor) error { return h.svc.RevokePanelToken(ctx, a, req.TokenId) }); err != nil {
		return fail(err)
	}
	return api.AdminRevokePanelMcpToken204Response{}, nil
}
