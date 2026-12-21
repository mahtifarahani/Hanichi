import { createAppColumnHelper } from '@bonyad/ravand/table'
import { IconLink } from '@tabler/icons-react'

import type { AdminAnnouncementItem, AdminRole } from '@/modules/API/types'
import { ADMIN_ROLE_LABELS } from '@/modules/Panel/permissions'

import {
  ANNOUNCEMENT_AUDIENCE_LABELS,
  ANNOUNCEMENT_AUDIENCE_VARIANTS,
} from '../../constants'

const col = createAppColumnHelper<AdminAnnouncementItem>()

export const announcementColumns = col.columns([
  col.accessor('title', {
    header: 'عنوان',
    cell: ({ row }) => (
      <div className="flex max-w-xs flex-col gap-1">
        <span className="font-medium text-foreground">
          {row.original.title}
        </span>
        {row.original.link && (
          <span
            dir="ltr"
            className="inline-flex items-center gap-1 truncate text-xs text-muted-foreground"
          >
            <IconLink className="size-3 shrink-0" />
            <span className="truncate">{row.original.link}</span>
          </span>
        )}
      </div>
    ),
  }),
  col.accessor('body', {
    header: 'متن اعلان',
    cell: ({ row }) => (
      <p className="line-clamp-2 max-w-md text-sm text-muted-foreground">
        {row.original.body}
      </p>
    ),
  }),
  col.accessor('audience', {
    header: 'مخاطبان',
    cell: ({ cell, row }) => {
      const { audience, targetRole, targetTeamId } = row.original
      const roleLabel = targetRole
        ? (ADMIN_ROLE_LABELS[targetRole as AdminRole] ?? targetRole)
        : undefined

      return (
        <div className="flex flex-col items-start gap-1">
          <cell.StatusCell
            labels={ANNOUNCEMENT_AUDIENCE_LABELS}
            variants={ANNOUNCEMENT_AUDIENCE_VARIANTS}
          />
          {audience === 'role' && roleLabel && (
            <span className="text-xs text-muted-foreground">{roleLabel}</span>
          )}
          {audience === 'group' && targetTeamId && (
            <span dir="ltr" className="font-mono text-xs text-muted-foreground">
              {targetTeamId}
            </span>
          )}
        </div>
      )
    },
  }),
  col.accessor('recipientCount', {
    header: 'گیرندگان',
    cell: ({ cell }) => <cell.NumberCell />,
  }),
  col.accessor('createdByLabel', {
    header: 'ارسال‌کننده',
    cell: ({ cell }) => <cell.TextCell />,
  }),
  col.accessor('createdAt', {
    header: 'تاریخ ارسال',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
])
