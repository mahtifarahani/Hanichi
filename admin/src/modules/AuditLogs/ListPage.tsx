import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { auditLogsQuery } from './api'
import { auditLogColumns } from './components/AuditLogsTable/columns'
import { auditLogsSearch } from './schemas'

const route = getRouteApi('/(app)/audit-logs/')

/** Staff actions, newest first, cursor-paged and filterable by action, target and date. */
export function AuditLogsListPage() {
  const search = route.useSearch()
  const logs = useQuery({
    ...auditLogsQuery(search),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, auditLogsSearch),
    columns: auditLogColumns,
    data: logs.data?.items ?? [],
    getRowId: (row) => row.id,
  })

  return (
    <PageLayout description="اقدامات کارکنان پنل؛ جدیدترین رویدادها در ابتدا.">
      <table.AppTable>
        <div className="flex flex-col gap-4">
          <table.DataTableToolbar />
          <table.DataTable
            query={logs}
            emptyTitle="رویدادی با این فیلترها ثبت نشده است"
          />
          <table.DataTablePagination
            cursors={{
              next: logs.data?.nextCursor ?? null,
              prev: search.cursor ? '' : null,
            }}
          />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
