import { useAppTable } from '@bonyad/ravand/table'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { userProjectColumns } from '@/modules/Projects/components/ProjectsTable/columns'

import { userProjectsQuery } from './api'

const route = getRouteApi('/(app)/users/$userId/projects')

export function UserProjectsPage() {
  const { userId } = route.useParams()
  const projects = useQuery(userProjectsQuery(userId))
  const table = useAppTable({
    columns: userProjectColumns,
    data: projects.data?.items ?? [],
  })

  return (
    <table.AppTable>
      <table.DataTable query={projects} emptyTitle="کاربر پروژه‌ای ندارد" />
    </table.AppTable>
  )
}
