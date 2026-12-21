import { createAppColumnHelper } from '@bonyad/ravand/table'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { IconStarFilled } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import type { AdminGroupSummary } from '@/modules/API/types'

import {
  GROUP_ACCESS_LABELS,
  GROUP_ACCESS_VARIANTS,
  GROUP_CATEGORY_LABELS,
  GROUP_CATEGORY_VARIANTS,
} from '../../constants'
import { GroupRowActions } from '../GroupRowActions/GroupRowActions'

const col = createAppColumnHelper<AdminGroupSummary>()

export const groupColumns = col.columns([
  col.accessor('name', {
    header: 'نام گروه',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <Link
          to="/groups/$teamId"
          params={{ teamId: row.original.id }}
          className="font-medium text-foreground hover:underline"
        >
          {row.original.name}
        </Link>
        {row.original.ownerName && (
          <span className="text-xs text-muted-foreground">
            مالک: {row.original.ownerName}
          </span>
        )}
      </div>
    ),
  }),
  col.accessor('code', {
    header: 'کد عضویت',
    cell: ({ cell }) => (
      <span className="font-mono text-xs">
        <cell.LtrCell />
      </span>
    ),
  }),
  col.accessor('category', {
    header: 'دسته‌بندی',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={GROUP_CATEGORY_LABELS}
        variants={GROUP_CATEGORY_VARIANTS}
      />
    ),
  }),
  col.accessor('access', {
    header: 'دسترسی',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={GROUP_ACCESS_LABELS}
        variants={GROUP_ACCESS_VARIANTS}
      />
    ),
  }),
  col.accessor('memberCount', {
    header: ({ header }) => <header.DataTableColumnHeader title="اعضا" />,
    cell: ({ cell }) => <cell.NumberCell />,
    meta: { label: 'اعضا' },
  }),
  col.accessor('avgRating', {
    id: 'rating',
    header: ({ header }) => <header.DataTableColumnHeader title="امتیاز" />,
    cell: ({ row }) => {
      const { avgRating, ratingCount } = row.original
      if (!ratingCount) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <IconStarFilled className="size-3.5 text-primary" />
          <span>{formatNumber(avgRating, { maximumFractionDigits: 1 })}</span>
          <span className="text-xs text-muted-foreground">
            ({formatNumber(ratingCount)})
          </span>
        </span>
      )
    },
    meta: { label: 'امتیاز' },
  }),
  col.accessor('pendingJoinRequests', {
    header: 'درخواست عضویت',
    cell: ({ cell }) => <cell.NumberCell />,
    meta: { label: 'درخواست عضویت' },
  }),
  col.accessor('createdAt', {
    header: ({ header }) => (
      <header.DataTableColumnHeader title="تاریخ ایجاد" />
    ),
    cell: ({ cell }) => <cell.DateCell />,
    meta: { label: 'تاریخ ایجاد' },
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <GroupRowActions group={row.original} />,
  }),
])
