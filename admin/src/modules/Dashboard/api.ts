import { queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminOverview,
  AdminTimeseries,
  AdminTimeseriesDays,
  AdminTimeseriesMetric,
} from '@/modules/API/types'

export const overviewQuery = () =>
  queryOptions({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) =>
      request<AdminOverview>('/admin/overview', { signal }),
  })

export const overviewTimeseriesQuery = (
  metric: AdminTimeseriesMetric,
  days: AdminTimeseriesDays,
) =>
  queryOptions({
    queryKey: ['admin', 'overview', 'timeseries', metric, days],
    queryFn: ({ signal }) =>
      request<AdminTimeseries>('/admin/overview/timeseries', {
        signal,
        query: { metric, days },
      }),
  })
