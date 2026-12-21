import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminSourceItem,
  AdminSourcesQuery,
  OffsetPage,
} from '@/modules/API/types'

import type { SourcesSearch } from './schemas'

const sourcesKey = ['admin', 'sources'] as const

export function sourcesQuery(search: SourcesSearch) {
  const query: AdminSourcesQuery = {
    q: search.q?.trim(),
    status: search.status,
    kind: search.kind,
    page: search.page,
    pageSize: search.pageSize,
  }
  return queryOptions({
    queryKey: [...sourcesKey, query],
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminSourceItem>>('/admin/sources', { query, signal }),
  })
}

export const retrySourceMutation = (source: AdminSourceItem) =>
  mutationOptions({
    mutationFn: () =>
      request<AdminSourceItem>(`/admin/sources/${source.id}/retry`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'منبع دوباره به صف پردازش اضافه شد.',
      invalidates: [
        sourcesKey,
        ['admin', 'projects', 'detail', source.projectId],
        ['admin', 'projects', 'list'],
        ['admin', 'projects', 'by-user', source.userId],
        ['admin', 'overview'],
        ['admin', 'jobs'],
      ],
    },
  })
