import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { commentsQuery } from './api'
import { commentColumns } from './components/CommentsTable/columns'
import { commentsSearch } from './schemas'

const route = getRouteApi('/(app)/comments/')

export function CommentsListPage() {
  const search = route.useSearch()
  const comments = useQuery({
    ...commentsQuery(search),
    placeholderData: keepPreviousData,
  })

  const table = useAppTable({
    ...useTableSearch(route, commentsSearch),
    columns: commentColumns,
    data: comments.data?.items ?? [],
    rowCount: comments.data?.total,
  })

  return (
    <PageLayout description="بررسی، حذف و بازیابی دیدگاه‌ها و پرسش‌های ثبت‌شده در گام‌های آموزشی.">
      <table.AppTable>
        <div className="flex flex-col gap-4">
          <table.DataTableToolbar />
          <table.DataTable
            query={comments}
            emptyTitle="دیدگاهی با این فیلترها یافت نشد."
          />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
