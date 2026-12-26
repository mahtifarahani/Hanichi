import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { agentJobsQuery } from '../../api'
import { agentJobColumns } from '../../components/AgentJobsTable'
import { agentJobsSearch } from '../../schemas'

const route = getRouteApi('/(app)/ai/agent-jobs')

/** Agent jobs tab: work queued for users' connected MCP agents, with expire. */
export function AIAgentJobsPage() {
  const search = route.useSearch()
  const jobs = useQuery({
    ...agentJobsQuery(search),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, agentJobsSearch),
    columns: agentJobColumns,
    data: jobs.data?.items ?? [],
    rowCount: jobs.data?.total,
    getRowId: (row) => row.id,
  })

  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.DataTableToolbar />
        <table.DataTable query={jobs} emptyTitle="کاری در صف ایجنت‌ها نیست" />
        <table.DataTablePagination />
      </div>
    </table.AppTable>
  )
}
