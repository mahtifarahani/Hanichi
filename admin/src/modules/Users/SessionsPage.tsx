import { useMemo } from 'react'

import { ConfirmButton } from '@bonyad/ravand/dialog'
import { useAppTable } from '@bonyad/ravand/table'
import { IconLogout } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { revokeSessionsMutation, userSessionsQuery } from './api'
import { sessionColumns } from './components/UserSessionsTable/columns'

const route = getRouteApi('/(app)/users/$userId/sessions')

export function UserSessionsPage() {
  const { userId } = route.useParams()
  const sessions = useQuery(userSessionsQuery(userId))
  const revokeAll = useMutation(revokeSessionsMutation(userId))
  const columns = useMemo(() => sessionColumns(userId), [userId])
  const table = useAppTable({ columns, data: sessions.data?.items ?? [] })

  return (
    <table.AppTable>
      <div className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">نشست‌های کاربر</h2>
          <ConfirmButton
            variant="outline"
            title="خاتمه همه نشست‌ها"
            description="کاربر از همهٔ دستگاه‌هایی که با این حساب وارد شده‌اند خارج می‌شود."
            confirmLabel="خاتمه همه نشست‌ها"
            confirmVariant="destructive"
            disabled={!sessions.data?.items.length}
            onConfirm={() => revokeAll.mutateAsync()}
          >
            <IconLogout data-icon="inline-start" />
            خاتمه همه نشست‌ها
          </ConfirmButton>
        </div>
        <table.DataTable query={sessions} emptyTitle="نشستی یافت نشد" />
      </div>
    </table.AppTable>
  )
}
