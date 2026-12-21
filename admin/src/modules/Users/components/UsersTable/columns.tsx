import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'
import { Link } from '@tanstack/react-router'

import type { AdminUserSummary } from '@/modules/API/types'
import {
  ADMIN_ROLE_LABELS,
  ADMIN_ROLE_VARIANTS,
} from '@/modules/Panel/permissions'

import { userStatusLabels } from '../../schemas'
import { UserActions } from '../UserActions/UserActions'

const col = createAppColumnHelper<AdminUserSummary>()

export const userColumns = col.columns([
  col.accessor('name', {
    header: ({ header }) => <header.DataTableColumnHeader title="کاربر" />,
    meta: { label: 'کاربر' },
    cell: ({ row }) => (
      <Link
        to="/users/$userId"
        params={{ userId: row.original.id }}
        className="inline-grid gap-0.5 text-start hover:underline"
      >
        <span className="font-medium">{row.original.name}</span>
        <bdi className="text-xs text-muted-foreground">
          {row.original.email}
        </bdi>
      </Link>
    ),
  }),
  col.accessor('role', {
    header: 'نقش',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={ADMIN_ROLE_LABELS}
        variants={ADMIN_ROLE_VARIANTS}
      />
    ),
  }),
  col.accessor('suspendedAt', {
    header: 'وضعیت',
    cell: ({ row }) =>
      row.original.suspendedAt ? (
        <Badge variant="destructive">{userStatusLabels.suspended}</Badge>
      ) : (
        <Badge variant="secondary">{userStatusLabels.active}</Badge>
      ),
  }),
  col.accessor('projectCount', {
    header: 'پروژه‌ها',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  col.accessor('activeSessions', {
    header: 'نشست‌های فعال',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  col.accessor('lastLoginAt', {
    header: ({ header }) => <header.DataTableColumnHeader title="آخرین ورود" />,
    meta: { label: 'آخرین ورود' },
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('createdAt', {
    header: ({ header }) => (
      <header.DataTableColumnHeader title="تاریخ عضویت" />
    ),
    meta: { label: 'تاریخ عضویت' },
    cell: ({ cell }) => <cell.DateCell />,
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <UserActions user={row.original} />,
  }),
])
