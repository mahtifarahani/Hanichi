import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { groupsQuery } from './api'
import { groupColumns } from './components/GroupsTable/columns'
import { groupsSearch } from './schemas'

const route = getRouteApi('/(app)/groups/')

export function GroupsListPage() {
  const search = route.useSearch()
  const groups = useQuery({
    ...groupsQuery(search),
    placeholderData: keepPreviousData,
  })

  const table = useAppTable({
    ...useTableSearch(route, groupsSearch),
    columns: groupColumns,
    data: groups.data?.items ?? [],
    rowCount: groups.data?.total,
  })

  return (
    <PageLayout description="مدیریت گروه‌های یادگیری، کدهای عضویت، اعضا و دیدگاه‌ها.">
      <table.AppTable>
        <div className="flex flex-col gap-4">
          <table.DataTableToolbar />
          <table.DataTable
            query={groups}
            emptyTitle="گروهی با این فیلترها یافت نشد."
          />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
