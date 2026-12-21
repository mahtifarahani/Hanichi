import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { projectsQuery } from './api'
import { managedProjectColumns } from './components/ProjectsTable/columns'
import { projectsSearch } from './schemas'

const route = getRouteApi('/(app)/projects/')

export function ProjectsListPage() {
  const projects = useQuery({
    ...projectsQuery(route.useSearch()),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, projectsSearch),
    columns: managedProjectColumns,
    data: projects.data?.items ?? [],
    rowCount: projects.data?.total,
  })

  return (
    <PageLayout title="پروژه‌ها" description="بررسی پروژه‌ها و وضعیت منابع آن‌ها">
      <table.AppTable>
        <div className="grid min-w-0 gap-4">
          <table.DataTableToolbar />
          <table.DataTable query={projects} emptyTitle="پروژه‌ای یافت نشد" />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
