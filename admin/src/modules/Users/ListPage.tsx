import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { usersQuery } from './api'
import { userColumns } from './components/UsersTable/columns'
import { usersSearch } from './schemas'

const route = getRouteApi('/(app)/users/')

export function UsersListPage() {
  const users = useQuery({
    ...usersQuery(route.useSearch()),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, usersSearch),
    columns: userColumns,
    data: users.data?.items ?? [],
    rowCount: users.data?.total,
  })

  return (
    <PageLayout title="کاربران" description="مشاهده و مدیریت حساب‌های کاربری">
      <table.AppTable>
        <div className="grid min-w-0 gap-4">
          <table.DataTableToolbar />
          <table.DataTable query={users} emptyTitle="کاربری یافت نشد" />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
