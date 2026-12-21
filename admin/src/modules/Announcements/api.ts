import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminAnnouncementItem,
  AdminAnnouncementsQuery,
  CreateAdminAnnouncementRequest,
  OffsetPage,
} from '@/modules/API/types'

import type { AnnouncementsSearch } from './schemas'

export const announcementsKeys = {
  all: ['admin', 'announcements'] as const,
  list: (query: AdminAnnouncementsQuery) =>
    ['admin', 'announcements', 'list', query] as const,
}

export function announcementsQuery(search: AnnouncementsSearch) {
  const query: AdminAnnouncementsQuery = {
    page: search.page,
    pageSize: search.pageSize,
  }

  return queryOptions({
    queryKey: announcementsKeys.list(query),
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminAnnouncementItem>>('/admin/announcements', {
        query,
        signal,
      }),
  })
}

export function createAnnouncementMutation() {
  return mutationOptions({
    mutationFn: (json: CreateAdminAnnouncementRequest) =>
      request<AdminAnnouncementItem>('/admin/announcements', {
        method: 'POST',
        json,
      }),
    meta: {
      successMessage: 'اعلان با موفقیت ارسال شد.',
      invalidates: [announcementsKeys.all],
    },
  })
}
