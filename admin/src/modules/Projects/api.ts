import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminProjectDetail,
  AdminProjectsQuery,
  AdminProjectSort,
  AdminProjectSummary,
  OffsetPage,
} from '@/modules/API/types'

import type { ProjectsSearch } from './schemas'

const projectsKey = ['admin', 'projects'] as const

export function projectsQuery(search: ProjectsSearch) {
  const sort = search.sort ?? '-createdAt'
  const descending = sort.startsWith('-')
  const query: AdminProjectsQuery = {
    q: search.q?.trim(),
    status: search.status,
    hasFailedSources: search.hasFailedSources,
    page: search.page,
    pageSize: search.pageSize,
    sort: (descending ? sort.slice(1) : sort) as AdminProjectSort,
    order: descending ? 'desc' : 'asc',
  }
  return queryOptions({
    queryKey: [...projectsKey, 'list', query],
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminProjectSummary>>('/admin/projects', {
        query,
        signal,
      }),
  })
}

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: [...projectsKey, 'detail', id],
    queryFn: ({ signal }) =>
      request<AdminProjectDetail>(`/admin/projects/${id}`, { signal }),
  })

export const deleteProjectMutation = (id: string) =>
  mutationOptions({
    mutationFn: () =>
      request<void>(`/admin/projects/${id}`, { method: 'DELETE' }),
    meta: {
      successMessage: 'پروژه حذف شد.',
      invalidates: [
        [...projectsKey, 'list'],
        [...projectsKey, 'by-user'],
        ['admin', 'sources'],
        ['admin', 'users'],
        ['admin', 'overview'],
      ],
    },
  })
