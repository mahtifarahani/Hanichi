import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'

import type { AdminMcpTokenItem } from '@/modules/API/types'

import { MCP_SCOPE_LABELS } from '../../constants'
import { McpTokenRowActions } from '../McpTokenRowActions/McpTokenRowActions'

const col = createAppColumnHelper<AdminMcpTokenItem>()

export const mcpTokenColumns = col.columns([
  col.accessor('name', {
    header: 'نام',
    cell: ({ cell }) => <cell.TextCell />,
  }),
  col.accessor('prefix', {
    header: 'پیشوند',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  col.accessor('userName', {
    header: 'مالک',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-foreground">
          {row.original.userName || '—'}
        </span>
        <span className="truncate text-xs text-muted-foreground" dir="ltr">
          {row.original.userEmail}
        </span>
      </div>
    ),
  }),
  col.accessor('scopes', {
    header: 'دسترسی‌ها',
    enableSorting: false,
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {row.original.scopes.map((scope) => (
          <Badge key={scope} variant="secondary">
            {MCP_SCOPE_LABELS[scope] ?? scope}
          </Badge>
        ))}
      </div>
    ),
  }),
  col.accessor('lastUsedAt', {
    header: 'آخرین استفاده',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('createdAt', {
    header: 'تاریخ ساخت',
    cell: ({ cell }) => <cell.DateCell />,
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <McpTokenRowActions token={row.original} />,
  }),
])
