import { parseDateRange } from '@bonyad/ravand/table'
import { parseISODate, toISODate } from '@bonyad/ui/lib/persian'
import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminProjectSummary,
  AdminUserDetail,
  AdminUserSession,
  AdminUserSort,
  AdminUserSummary,
  AdminUsersQuery,
  DeleteUserRequest,
  ItemsResponse,
  OffsetPage,
  SuspendUserRequest,
  UpdateAdminUserRequest,
  UpdateAdminUserRoleRequest,
} from '@/modules/API/types'

import type { UsersSearch } from './schemas'

const usersKey = ['admin', 'users'] as const
const listsKey = [...usersKey, 'list'] as const
const userKey = (id: string) => [...usersKey, 'detail', id] as const

function dateBoundary(value?: string, exclusiveEnd = false) {
  if (!value) return undefined
  const date = parseISODate(value)
  if (toISODate(date) !== value) return undefined
  if (exclusiveEnd) date.setDate(date.getDate() + 1)
  return date.toISOString()
}

export function usersQuery(search: UsersSearch) {
  const range = parseDateRange(search.createdAt)
  const sort = search.sort ?? '-createdAt'
  const descending = sort.startsWith('-')
  const query: AdminUsersQuery = {
    q: search.q?.trim(),
    role: search.role,
    status: search.status,
    onboarded: search.onboarded,
    createdFrom: dateBoundary(range?.from),
    createdTo: dateBoundary(range?.to, true),
    page: search.page,
    pageSize: search.pageSize,
    sort: (descending ? sort.slice(1) : sort) as AdminUserSort,
    order: descending ? 'desc' : 'asc',
  }
  return queryOptions({
    queryKey: [...listsKey, query],
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminUserSummary>>('/admin/users', { query, signal }),
  })
}

export const userQuery = (id: string) =>
  queryOptions({
    queryKey: userKey(id),
    queryFn: ({ signal }) =>
      request<AdminUserDetail>(`/admin/users/${id}`, { signal }),
  })

export const userSessionsQuery = (id: string) =>
  queryOptions({
    queryKey: [...userKey(id), 'sessions'],
    queryFn: ({ signal }) =>
      request<ItemsResponse<AdminUserSession>>(`/admin/users/${id}/sessions`, {
        signal,
      }),
  })

export const userProjectsQuery = (id: string) =>
  queryOptions({
    queryKey: ['admin', 'projects', 'by-user', id],
    queryFn: ({ signal }) =>
      request<ItemsResponse<AdminProjectSummary>>(
        `/admin/users/${id}/projects`,
        { signal },
      ),
  })

export const updateUserMutation = (id: string) =>
  mutationOptions({
    mutationFn: (json: UpdateAdminUserRequest) =>
      request<AdminUserDetail>(`/admin/users/${id}`, { method: 'PATCH', json }),
    meta: {
      successMessage: 'اطلاعات کاربر ذخیره شد.',
      invalidates: [listsKey, userKey(id), ['admin', 'projects']],
    },
  })

export const changeRoleMutation = (id: string) =>
  mutationOptions({
    mutationFn: (json: UpdateAdminUserRoleRequest) =>
      request<AdminUserDetail>(`/admin/users/${id}/role`, {
        method: 'PUT',
        json,
      }),
    meta: {
      successMessage: 'نقش کاربر تغییر کرد.',
      invalidates: [listsKey, userKey(id), ['admin', 'overview']],
    },
  })

export const suspendUserMutation = (id: string) =>
  mutationOptions({
    mutationFn: (json: SuspendUserRequest) =>
      request<AdminUserDetail>(`/admin/users/${id}/suspend`, {
        method: 'POST',
        json,
      }),
    meta: {
      successMessage: 'حساب کاربر معلق شد.',
      invalidates: [
        listsKey,
        userKey(id),
        ['admin', 'overview'],
        ['admin', 'jobs'],
        ['admin', 'ai', 'mcp-tokens'],
        ['admin', 'ai', 'agent-jobs'],
        ['admin', 'system', 'admin-mcp-tokens'],
      ],
    },
  })

export const unsuspendUserMutation = (id: string) =>
  mutationOptions({
    mutationFn: () =>
      request<AdminUserDetail>(`/admin/users/${id}/unsuspend`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'تعلیق حساب کاربر رفع شد.',
      invalidates: [listsKey, userKey(id), ['admin', 'overview']],
    },
  })

export const deleteUserMutation = (id: string) =>
  mutationOptions({
    mutationFn: (json: DeleteUserRequest) =>
      request<void>(`/admin/users/${id}`, { method: 'DELETE', json }),
    meta: {
      successMessage: 'حساب کاربر حذف شد.',
      invalidates: [
        listsKey,
        ['admin', 'overview'],
        ['admin', 'projects'],
        ['admin', 'sources'],
      ],
    },
  })

export const revokeSessionsMutation = (id: string) =>
  mutationOptions({
    mutationFn: (sessionId?: string) =>
      request<void>(
        `/admin/users/${id}/sessions${sessionId ? `/${sessionId}` : ''}`,
        {
          method: 'DELETE',
        },
      ),
    meta: {
      successMessage: 'نشست‌های انتخاب‌شده خاتمه یافتند.',
      invalidates: [listsKey, userKey(id)],
    },
  })
