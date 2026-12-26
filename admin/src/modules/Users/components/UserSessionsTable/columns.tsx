import { ConfirmButton } from '@bonyad/ravand/dialog'
import { actionsColumn, createAppColumnHelper } from '@bonyad/ravand/table'
import { useMutation } from '@tanstack/react-query'

import type { AdminUserSession } from '@/modules/API/types'

import { revokeSessionsMutation } from '../../api'

const col = createAppColumnHelper<AdminUserSession>()

export function sessionColumns(userId: string) {
  return col.columns([
    col.accessor('ip', {
      header: 'نشانی آی‌پی',
      cell: ({ cell }) => <cell.LtrCell />,
    }),
    col.accessor('userAgent', {
      header: 'مرورگر و دستگاه',
      cell: ({ row }) => (
        <bdi className="block max-w-64 truncate" title={row.original.userAgent}>
          {row.original.userAgent || '—'}
        </bdi>
      ),
    }),
    col.accessor('createdAt', {
      header: 'شروع نشست',
      cell: ({ cell }) => <cell.DateCell withTime />,
    }),
    col.accessor('lastSeenAt', {
      header: 'آخرین فعالیت',
      cell: ({ cell }) => <cell.DateCell withTime />,
    }),
    col.accessor('expiresAt', {
      header: 'پایان اعتبار',
      cell: ({ cell }) => <cell.DateCell withTime />,
    }),
    actionsColumn<AdminUserSession>((row) => (
      <RevokeSessionButton userId={userId} session={row} />
    )),
  ])
}

function RevokeSessionButton({
  userId,
  session,
}: {
  userId: string
  session: AdminUserSession
}) {
  const revoke = useMutation(revokeSessionsMutation(userId))
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      title="خاتمهٔ نشست"
      description="کاربر از دستگاه مربوط به این نشست خارج می‌شود."
      confirmLabel="خاتمهٔ نشست"
      confirmVariant="destructive"
      onConfirm={() => revoke.mutateAsync(session.id)}
    >
      خاتمه
    </ConfirmButton>
  )
}
