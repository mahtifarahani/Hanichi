import { parseDateRange } from '@bonyad/ravand/table'
import { parseISODate, toISODate } from '@bonyad/ui/lib/persian'
import { queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type { AdminAuditLogItem, CursorPage } from '@/modules/API/types'

import type { AuditLogsSearch } from './schemas'

export const auditLogsKeys = {
  all: ['admin', 'audit-logs'] as const,
  list: (search: AuditLogsSearch) =>
    ['admin', 'audit-logs', 'list', search] as const,
}

function dateBoundary(value?: string, exclusiveEnd = false) {
  if (!value) return undefined
  const date = parseISODate(value)
  if (toISODate(date) !== value) return undefined
  if (exclusiveEnd) date.setDate(date.getDate() + 1)
  return date.toISOString()
}

/** The list's URL state → the API's parameters (the date range becomes RFC3339 from / to). */
export const auditLogsQuery = (search: AuditLogsSearch) =>
  queryOptions({
    queryKey: auditLogsKeys.list(search),
    queryFn: ({ signal }) => {
      const created = parseDateRange(search.createdAt)
      return request<CursorPage<AdminAuditLogItem>>('/admin/audit-logs', {
        signal,
        query: {
          action: search.action,
          targetType: search.targetType,
          from: dateBoundary(created?.from),
          to: dateBoundary(created?.to, true),
          cursor: search.cursor,
          limit: search.pageSize,
        },
      })
    },
  })
