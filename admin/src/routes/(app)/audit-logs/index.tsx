import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconHistory } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { AuditLogsListPage } from '@/modules/AuditLogs/ListPage'
import { auditLogsSearch } from '@/modules/AuditLogs/schemas'

export const Route = createFileRoute('/(app)/audit-logs/')({
  staticData: {
    title: 'گزارش ممیزی',
    icon: IconHistory,
    permission: 'audit.read',
    menu: { order: 10 },
    hotkey: ['G', 'L'],
  },
  validateSearch: auditLogsSearch,
  search: { middlewares: tableSearchMiddlewares(auditLogsSearch) },
  component: AuditLogsListPage,
})
