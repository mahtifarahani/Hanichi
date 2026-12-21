import { createAppColumnHelper, useAppTable } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'

import type { AdminPanelMcpToken } from '@/modules/API/types'

import { ADMIN_MCP_SCOPE_META } from '../../constants'
import { AdminMcpTokenRowActions } from '../AdminMcpTokenRowActions/AdminMcpTokenRowActions'

const col = createAppColumnHelper<AdminPanelMcpToken>()

const adminMcpTokenColumns = col.columns([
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
          <Badge
            key={scope}
            variant={scope === 'write' ? 'default' : 'secondary'}
          >
            {ADMIN_MCP_SCOPE_META[scope]?.label ?? scope}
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
    cell: ({ row }) => <AdminMcpTokenRowActions token={row.original} />,
  }),
])

/** Active Admin MCP tokens: an in-memory table (the API returns them all). */
export function AdminMcpTokensTable({
  tokens,
  query,
}: {
  tokens: AdminPanelMcpToken[]
  query: {
    isPending: boolean
    isError: boolean
    isFetching: boolean
    error: unknown
    refetch: () => unknown
  }
}) {
  const table = useAppTable({
    columns: adminMcpTokenColumns,
    data: tokens,
    getRowId: (row) => row.id,
  })

  return (
    <table.AppTable>
      <table.DataTable
        query={query}
        emptyTitle="هنوز توکن Admin MCP فعالی ساخته نشده است"
      />
    </table.AppTable>
  )
}
