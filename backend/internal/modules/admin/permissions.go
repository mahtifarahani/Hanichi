// Package admin serves the staff-only admin panel API (/api/admin/*) and the admin panel MCP
// server (/mcp/admin). Every operation checks a permission derived from the caller's live role.
package admin

import (
	"slices"

	"github.com/mahtifarahani/hanichi/backend/internal/api"
	"github.com/mahtifarahani/hanichi/backend/internal/modules/auth"
)

// Perm is one admin capability (AdminPermission in api/openapi.yaml).
type Perm = api.AdminPermission

const (
	PermOverviewRead      = api.AdminPermissionOverviewRead
	PermAuditRead         = api.AdminPermissionAuditRead
	PermContentModerate   = api.AdminPermissionContentModerate
	PermGroupsModerate    = api.AdminPermissionGroupsModerate
	PermUsersRead         = api.AdminPermissionUsersRead
	PermUsersSuspend      = api.AdminPermissionUsersSuspend
	PermUsersSessions     = api.AdminPermissionUsersSessions
	PermUsersRoles        = api.AdminPermissionUsersRoles
	PermUsersDelete       = api.AdminPermissionUsersDelete
	PermProjectsManage    = api.AdminPermissionProjectsManage
	PermSourcesRetry      = api.AdminPermissionSourcesRetry
	PermAIRead            = api.AdminPermissionAiRead
	PermMCPManage         = api.AdminPermissionMcpManage
	PermJobsRead          = api.AdminPermissionJobsRead
	PermJobsManage        = api.AdminPermissionJobsManage
	PermAnnouncementsSend = api.AdminPermissionAnnouncementsSend
	PermSystemRead        = api.AdminPermissionSystemRead
)

var (
	moderatorPerms = []Perm{
		PermOverviewRead, PermAuditRead, PermContentModerate, PermGroupsModerate, PermUsersRead,
	}
	adminPerms = append(slices.Clone(moderatorPerms),
		PermUsersSuspend, PermUsersSessions, PermProjectsManage, PermSourcesRetry, PermAIRead,
		PermMCPManage, PermJobsRead, PermJobsManage, PermAnnouncementsSend, PermSystemRead,
	)
	superAdminPerms = append(slices.Clone(adminPerms), PermUsersRoles, PermUsersDelete)
)

// RoleRank orders roles: user (0) < moderator (1) < admin (2) < super_admin (3). Unknown roles rank -1.
func RoleRank(role string) int {
	switch role {
	case auth.RoleUser:
		return 0
	case auth.RoleModerator:
		return 1
	case auth.RoleAdmin:
		return 2
	case auth.RoleSuperAdmin:
		return 3
	default:
		return -1
	}
}

// IsStaff reports whether role may use the admin panel at all.
func IsStaff(role string) bool { return RoleRank(role) > 0 }

// PermissionsForRole lists the permissions of role, in a stable order. Learners get none.
func PermissionsForRole(role string) []Perm {
	switch role {
	case auth.RoleModerator:
		return slices.Clone(moderatorPerms)
	case auth.RoleAdmin:
		return slices.Clone(adminPerms)
	case auth.RoleSuperAdmin:
		return slices.Clone(superAdminPerms)
	default:
		return []Perm{}
	}
}

// HasPerm reports whether role grants perm.
func HasPerm(role string, perm Perm) bool {
	switch role {
	case auth.RoleModerator:
		return slices.Contains(moderatorPerms, perm)
	case auth.RoleAdmin:
		return slices.Contains(adminPerms, perm)
	case auth.RoleSuperAdmin:
		return slices.Contains(superAdminPerms, perm)
	default:
		return false
	}
}

// CanActOn reports whether a staff member may change an account of targetRole: a super admin may
// act on anyone (the database keeps one active super admin), everyone else only on lower ranks.
func CanActOn(actorRole, targetRole string) bool {
	if actorRole == auth.RoleSuperAdmin {
		return true
	}
	return IsStaff(actorRole) && RoleRank(actorRole) > RoleRank(targetRole)
}
