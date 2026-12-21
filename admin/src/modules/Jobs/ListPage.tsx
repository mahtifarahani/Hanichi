import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { jobsQuery } from './api'
import { jobColumns } from './components/JobsTable/columns'
import { QueueCards } from './components/QueueCards/QueueCards'
import { jobsSearch } from './schemas'

const route = getRouteApi('/(app)/jobs/')

/** River queues (cards) and a cursor-paged list of background jobs. */
export function JobsListPage() {
  const search = route.useSearch()
  const jobs = useQuery({
    ...jobsQuery(search),
    placeholderData: keepPreviousData,
  })
  const table = useAppTable({
    ...useTableSearch(route, jobsSearch),
    columns: jobColumns,
    data: jobs.data?.items ?? [],
    getRowId: (row) => row.id,
  })

  return (
    <PageLayout description="وضعیت صف‌های River و کارهای پس‌زمینه؛ اجرای دوباره، لغو و حذف کارها.">
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-foreground">صف‌ها</h2>
          <QueueCards />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-foreground">کارها</h2>
          <table.AppTable>
            <div className="flex flex-col gap-4">
              <table.DataTableToolbar />
              <table.DataTable
                query={jobs}
                emptyTitle="کاری با این فیلترها یافت نشد"
              />
              <table.DataTablePagination
                cursors={{
                  next: jobs.data?.nextCursor ?? null,
                  prev: search.cursor ? '' : null,
                }}
              />
            </div>
          </table.AppTable>
        </section>
      </div>
    </PageLayout>
  )
}
