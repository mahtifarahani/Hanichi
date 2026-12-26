import { actionsColumn, createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'

import type { AdminAuditLogItem } from '@/modules/API/types'

import { AuditDetailsButton } from '../AuditDetailsButton'

const col = createAppColumnHelper<AdminAuditLogItem>()

export const auditLogColumns = col.columns([
  col.accessor('createdAt', {
    header: 'زمان',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('actorLabel', {
    header: 'انجام‌دهنده',
    cell: ({ cell }) => <cell.TextCell />,
  }),
  col.accessor('action', {
    header: 'اقدام',
    cell: ({ row }) => (
      <Badge variant="outline" dir="ltr">
        {row.original.action}
      </Badge>
    ),
  }),
  col.accessor('targetType', {
    header: 'هدف',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col">
        <span className="text-foreground" dir="ltr">
          {row.original.targetType}
        </span>
        {row.original.targetId ? (
          <span
            className="truncate font-mono text-xs text-muted-foreground"
            dir="ltr"
            title={row.original.targetId}
          >
            {row.original.targetId}
          </span>
        ) : null}
      </div>
    ),
  }),
  col.accessor('ip', {
    header: 'IP',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  actionsColumn<AdminAuditLogItem>((row) => <AuditDetailsButton log={row} />, {
    label: 'جزئیات',
  }),
])
