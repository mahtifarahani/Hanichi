import { dateRange, tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

// --- Audit logs: the URL contract of /audit-logs (cursor paging) ---

export const auditLogsSearch = tableSearch({
  filters: {
    action: z
      .string()
      .optional()
      .meta({ label: 'اقدام', placeholder: 'مثلاً user.suspend' }),
    targetType: z
      .string()
      .optional()
      .meta({ label: 'نوع هدف', placeholder: 'مثلاً user' }),
    createdAt: dateRange().optional().meta({ label: 'بازه تاریخ' }),
  },
  pagination: 'cursor',
  pageSize: 20,
})

export type AuditLogsSearch = z.infer<typeof auditLogsSearch>
