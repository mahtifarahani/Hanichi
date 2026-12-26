import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { mcpTokensQuery } from '../../api'
import { mcpTokenColumns } from '../../components/McpTokensTable'
import { mcpTokensSearch } from '../../schemas'

const route = getRouteApi('/(app)/ai/tokens')

/** Tokens tab: every user's MCP token, searchable, with revoke. */
export function AIMcpTokensPage() {
  const search = route.useSearch()
  const tokens = useQuery({
    ...mcpTokensQuery(search),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, mcpTokensSearch),
    columns: mcpTokenColumns,
    data: tokens.data?.items ?? [],
    rowCount: tokens.data?.total,
    getRowId: (row) => row.id,
  })

  return (
    <table.AppTable>
      <div className="flex flex-col gap-4">
        <table.DataTableToolbar />
        <table.DataTable query={tokens} emptyTitle="توکن MCP فعالی یافت نشد" />
        <table.DataTablePagination />
      </div>
    </table.AppTable>
  )
}
