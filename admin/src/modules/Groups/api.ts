import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminGroupDetail,
  AdminGroupReview,
  AdminGroupSort,
  AdminGroupSummary,
  AdminGroupsQuery,
  ItemsResponse,
  OffsetPage,
  RegenerateGroupCodeResponse,
  TransferGroupOwnerRequest,
  UpdateAdminGroupRequest,
} from '@/modules/API/types'

import type { GroupsSearch } from './schemas'

export const groupsKeys = {
  all: ['admin', 'groups'] as const,
  lists: () => ['admin', 'groups', 'list'] as const,
  list: (query: AdminGroupsQuery) =>
    ['admin', 'groups', 'list', query] as const,
  detail: (teamId: string) => ['admin', 'groups', 'detail', teamId] as const,
  reviews: (teamId: string) =>
    ['admin', 'groups', 'detail', teamId, 'reviews'] as const,
}

export function groupsQuery(search: GroupsSearch) {
  const sort = search.sort ?? '-createdAt'
  const descending = sort.startsWith('-')
  const query: AdminGroupsQuery = {
    q: search.q?.trim(),
    category: search.category,
    access: search.access,
    sort: (descending ? sort.slice(1) : sort) as AdminGroupSort,
    order: descending ? 'desc' : 'asc',
    page: search.page,
    pageSize: search.pageSize,
  }

  return queryOptions({
    queryKey: groupsKeys.list(query),
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminGroupSummary>>('/admin/groups', {
        query,
        signal,
      }),
  })
}

export function groupQuery(teamId: string) {
  return queryOptions({
    queryKey: groupsKeys.detail(teamId),
    queryFn: ({ signal }) =>
      request<AdminGroupDetail>(`/admin/groups/${teamId}`, { signal }),
  })
}

export function groupReviewsQuery(teamId: string) {
  return queryOptions({
    queryKey: groupsKeys.reviews(teamId),
    queryFn: ({ signal }) =>
      request<ItemsResponse<AdminGroupReview>>(
        `/admin/groups/${teamId}/reviews`,
        { signal },
      ),
  })
}

export function updateGroupMutation(teamId: string) {
  return mutationOptions({
    mutationFn: (json: UpdateAdminGroupRequest) =>
      request<AdminGroupDetail>(`/admin/groups/${teamId}`, {
        method: 'PATCH',
        json,
      }),
    meta: {
      successMessage: 'اطلاعات گروه ذخیره شد.',
      invalidates: [groupsKeys.all],
    },
  })
}

export function regenerateGroupCodeMutation() {
  return mutationOptions({
    mutationFn: (teamId: string) =>
      request<RegenerateGroupCodeResponse>(
        `/admin/groups/${teamId}/regenerate-code`,
        { method: 'POST' },
      ),
    meta: {
      successMessage: 'کد عضویت جدید ایجاد شد.',
      invalidates: [groupsKeys.all],
    },
  })
}

export function deleteGroupMutation() {
  return mutationOptions({
    mutationFn: (teamId: string) =>
      request<void>(`/admin/groups/${teamId}`, { method: 'DELETE' }),
    meta: {
      successMessage: 'گروه حذف شد.',
      invalidates: [groupsKeys.all, ['admin', 'overview']],
    },
  })
}

export function transferGroupOwnerMutation(teamId: string) {
  return mutationOptions({
    mutationFn: (json: TransferGroupOwnerRequest) =>
      request<void>(`/admin/groups/${teamId}/owner`, {
        method: 'PUT',
        json,
      }),
    meta: {
      successMessage: 'مالکیت گروه منتقل شد.',
      invalidates: [groupsKeys.all],
    },
  })
}

export function removeGroupMemberMutation(teamId: string) {
  return mutationOptions({
    mutationFn: (userId: string) =>
      request<void>(`/admin/groups/${teamId}/members/${userId}`, {
        method: 'DELETE',
      }),
    meta: {
      successMessage: 'عضو از گروه حذف شد.',
      invalidates: [groupsKeys.all],
    },
  })
}

export function deleteGroupReviewMutation(teamId: string) {
  return mutationOptions({
    mutationFn: (userId: string) =>
      request<void>(`/admin/groups/${teamId}/reviews/${userId}`, {
        method: 'DELETE',
      }),
    meta: {
      successMessage: 'دیدگاه حذف شد.',
      invalidates: [groupsKeys.all],
    },
  })
}
