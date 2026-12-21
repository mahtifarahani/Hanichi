import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminJobItem,
  AdminJobsStatsResponse,
  AdminQueueItem,
  CursorPage,
  ItemsResponse,
} from '@/modules/API/types'

import type { JobsSearch } from './schemas'

export const jobsKeys = {
  all: ['admin', 'jobs'] as const,
  queues: () => ['admin', 'jobs', 'queues'] as const,
  stats: () => ['admin', 'jobs', 'stats'] as const,
  list: (search: JobsSearch) => ['admin', 'jobs', 'list', search] as const,
}

export const queuesQuery = () =>
  queryOptions({
    queryKey: jobsKeys.queues(),
    queryFn: ({ signal }) =>
      request<ItemsResponse<AdminQueueItem>>('/admin/queues', { signal }),
    refetchInterval: 15_000,
  })

export const jobsStatsQuery = () =>
  queryOptions({
    queryKey: jobsKeys.stats(),
    queryFn: ({ signal }) =>
      request<AdminJobsStatsResponse>('/admin/jobs/stats', { signal }),
    refetchInterval: 15_000,
  })

export const jobsQuery = (search: JobsSearch) =>
  queryOptions({
    queryKey: jobsKeys.list(search),
    queryFn: ({ signal }) =>
      request<CursorPage<AdminJobItem>>('/admin/jobs', {
        signal,
        query: {
          state: search.state,
          queue: search.queue,
          kind: search.kind,
          cursor: search.cursor,
          limit: search.pageSize,
        },
      }),
  })

export const pauseQueue = () =>
  mutationOptions({
    mutationFn: (name: string) =>
      request<void>(`/admin/queues/${encodeURIComponent(name)}/pause`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'صف متوقف شد.',
      invalidates: [jobsKeys.all],
    },
  })

export const resumeQueue = () =>
  mutationOptions({
    mutationFn: (name: string) =>
      request<void>(`/admin/queues/${encodeURIComponent(name)}/resume`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'صف از سر گرفته شد.',
      invalidates: [jobsKeys.all],
    },
  })

export const retryJob = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/jobs/${encodeURIComponent(id)}/retry`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'کار برای اجرای دوباره در صف قرار گرفت.',
      invalidates: [jobsKeys.all],
    },
  })

export const cancelJob = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/jobs/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'کار لغو شد.',
      invalidates: [jobsKeys.all],
    },
  })

export const deleteJob = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/jobs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    meta: {
      successMessage: 'کار حذف شد.',
      invalidates: [jobsKeys.all],
    },
  })
