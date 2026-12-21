import { createAppColumnHelper, useAppTable } from '@bonyad/ravand/table'

import type { AdminAiTopUser } from '@/modules/API/types'

const col = createAppColumnHelper<AdminAiTopUser>()

const topUserColumns = col.columns([
  col.accessor('userName', {
    header: 'کاربر',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-foreground">
          {row.original.userName || '—'}
        </span>
        <span className="truncate text-xs text-muted-foreground" dir="ltr">
          {row.original.userEmail}
        </span>
      </div>
    ),
  }),
  col.accessor('requests', {
    header: 'درخواست‌ها',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  col.accessor('tokensIn', {
    header: 'توکن ورودی',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  col.accessor('tokensOut', {
    header: 'توکن خروجی',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
])

/** The heaviest AI users of the selected range: an in-memory table (no URL state). */
export function AiTopUsersTable({
  users,
  query,
}: {
  users: AdminAiTopUser[]
  query: {
    isPending: boolean
    isError: boolean
    isFetching: boolean
    error: unknown
    refetch: () => unknown
  }
}) {
  const table = useAppTable({
    columns: topUserColumns,
    data: users,
    getRowId: (row) => row.userId,
  })

  return (
    <table.AppTable>
      <table.DataTable
        query={query}
        emptyTitle="در این بازه مصرفی ثبت نشده است"
      />
    </table.AppTable>
  )
}
