package admin

// errorResponse satisfies every admin operation's response interface, one Visit method per operation.

import "net/http"

func (r errorResponse) VisitAdminListAgentJobsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminExpireAgentJobResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminGetAiConfigResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminGetAiUsageResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminListAnnouncementsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminCreateAnnouncementResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListAuditLogsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListCommentsResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminDeleteCommentResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminRestoreCommentResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListGroupsResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminDeleteGroupResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminGetGroupResponse(w http.ResponseWriter) error    { return r.write(w) }
func (r errorResponse) VisitAdminUpdateGroupResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminRemoveGroupMemberResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminTransferGroupOwnerResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminRegenerateGroupCodeResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListGroupReviewsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminDeleteGroupReviewResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListJobsResponse(w http.ResponseWriter) error    { return r.write(w) }
func (r errorResponse) VisitAdminGetJobStatsResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminDeleteJobResponse(w http.ResponseWriter) error   { return r.write(w) }
func (r errorResponse) VisitAdminCancelJobResponse(w http.ResponseWriter) error   { return r.write(w) }
func (r errorResponse) VisitAdminRetryJobResponse(w http.ResponseWriter) error    { return r.write(w) }
func (r errorResponse) VisitAdminListPanelMcpTokensResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminCreatePanelMcpTokenResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminRevokePanelMcpTokenResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListMcpTokensResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminRevokeMcpTokenResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminGetMeResponse(w http.ResponseWriter) error       { return r.write(w) }
func (r errorResponse) VisitAdminGetOverviewResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminGetOverviewTimeseriesResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListProjectsResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminDeleteProjectResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminGetProjectResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminListQueuesResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminPauseQueueResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminResumeQueueResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminListSourcesResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminRetrySourceResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminGetSystemHealthResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListUsersResponse(w http.ResponseWriter) error  { return r.write(w) }
func (r errorResponse) VisitAdminDeleteUserResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminGetUserResponse(w http.ResponseWriter) error    { return r.write(w) }
func (r errorResponse) VisitAdminUpdateUserResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminListUserProjectsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminSetUserRoleResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminRevokeUserSessionsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminListUserSessionsResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminRevokeUserSessionResponse(w http.ResponseWriter) error {
	return r.write(w)
}
func (r errorResponse) VisitAdminSuspendUserResponse(w http.ResponseWriter) error { return r.write(w) }
func (r errorResponse) VisitAdminUnsuspendUserResponse(w http.ResponseWriter) error {
	return r.write(w)
}
