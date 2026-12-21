import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { sourcesQuery } from './api'
import { queueSourceColumns } from './components/SourcesTable/columns'
import { sourcesSearch } from './schemas'

const route = getRouteApi('/(app)/sources/')

export function SourcesListPage() {
  const sources = useQuery({
    ...sourcesQuery(route.useSearch()),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, sourcesSearch),
    columns: queueSourceColumns,
    data: sources.data?.items ?? [],
    rowCount: sources.data?.total,
  })

  return (
    <PageLayout
      title="صف منابع"
      description="پیگیری پردازش منابع و تلاش دوباره برای منابع خطادار"
    >
      <table.AppTable>
        <div className="grid min-w-0 gap-4">
          <table.DataTableToolbar />
          <table.DataTable query={sources} emptyTitle="منبعی یافت نشد" />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
