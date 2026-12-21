import { showModal } from '@bonyad/ravand/dialog'
import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'
import { IconCheck } from '@tabler/icons-react'

import type { AdminCommentItem } from '@/modules/API/types'

import { COMMENT_KIND_LABELS, COMMENT_KIND_VARIANTS } from '../../constants'
import { CommentDetailDialog } from '../CommentDetailDialog/CommentDetailDialog'
import { CommentRowActions } from '../CommentRowActions/CommentRowActions'

const col = createAppColumnHelper<AdminCommentItem>()

export const commentColumns = col.columns([
  col.accessor('authorName', {
    header: 'نویسنده',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="font-medium">{row.original.authorName}</span>
        <span dir="ltr" className="text-start text-xs text-muted-foreground">
          {row.original.authorEmail}
        </span>
      </div>
    ),
  }),
  col.accessor('kind', {
    header: 'نوع',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={COMMENT_KIND_LABELS}
        variants={COMMENT_KIND_VARIANTS}
      />
    ),
  }),
  col.display({
    id: 'context',
    header: 'زمینه',
    cell: ({ row }) => (
      <div className="flex max-w-xs flex-col gap-0.5 text-xs">
        {row.original.teamName && (
          <span className="truncate font-medium text-foreground">
            گروه: {row.original.teamName}
          </span>
        )}
        <span className="truncate text-muted-foreground">
          پروژه: {row.original.projectTitle}
        </span>
        <span className="truncate text-muted-foreground">
          گام: {row.original.stepTitle}
        </span>
      </div>
    ),
  }),
  col.accessor('body', {
    header: 'متن',
    cell: ({ row }) => (
      <button
        type="button"
        className="line-clamp-2 max-w-sm cursor-pointer text-start text-sm text-foreground hover:underline"
        onClick={() =>
          void showModal(CommentDetailDialog, { comment: row.original })
        }
      >
        {row.original.body}
      </button>
    ),
  }),
  col.display({
    id: 'status',
    header: 'وضعیت',
    cell: ({ row }) => {
      const isDeleted = Boolean(row.original.deletedAt)
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={isDeleted ? 'destructive' : 'outline'}>
            {isDeleted ? 'حذف‌شده' : 'فعال'}
          </Badge>
          {row.original.resolved && (
            <Badge variant="secondary">
              <IconCheck data-icon="inline-start" />
              حل‌شده
            </Badge>
          )}
        </div>
      )
    },
  }),
  col.accessor('createdAt', {
    header: 'تاریخ ثبت',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <CommentRowActions comment={row.original} />,
  }),
])
