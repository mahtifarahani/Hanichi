import { useMemo } from 'react'
import { type DataTableQuery, useAppTable } from '@bonyad/ravand/table'

import type { AdminGroupReview } from '@/modules/API/types'

import { createGroupReviewColumns } from './columns'

export interface GroupReviewsTableProps {
  teamId: string
  reviews: AdminGroupReview[]
  query: DataTableQuery
}

export function GroupReviewsTable({
  teamId,
  reviews,
  query,
}: GroupReviewsTableProps) {
  const columns = useMemo(() => createGroupReviewColumns(teamId), [teamId])

  const table = useAppTable({
    columns,
    data: reviews,
    getRowId: (row) => row.userId,
  })

  return (
    <table.AppTable>
      <table.DataTable
        query={query}
        emptyTitle="دیدگاه و امتیازی برای این گروه ثبت نشده است."
      />
    </table.AppTable>
  )
}
