import { showConfirm } from '@bonyad/ravand/dialog'
import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Button } from '@bonyad/ui/button'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { IconStarFilled, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminGroupReview } from '@/modules/API/types'

import { deleteGroupReviewMutation } from '../../api'

interface ReviewRowActionsProps {
  teamId: string
  review: AdminGroupReview
}

function ReviewRowActions({ teamId, review }: ReviewRowActionsProps) {
  const deleteReview = useMutation(deleteGroupReviewMutation(teamId))

  const handleDelete = async () => {
    const confirmed = await showConfirm({
      title: 'حذف دیدگاه و امتیاز',
      description: `دیدگاه و امتیاز ثبت‌شده توسط «${review.userName}» حذف شود؟ این عملیات برگشت‌پذیر نیست.`,
      confirmLabel: 'حذف دیدگاه',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    await deleteReview.mutateAsync(review.userId).catch(() => undefined)
  }

  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`حذف دیدگاه ${review.userName}`}
        title="حذف دیدگاه"
        disabled={deleteReview.isPending}
        onClick={() => void handleDelete()}
      >
        <IconTrash className="text-destructive" />
      </Button>
    </div>
  )
}

const col = createAppColumnHelper<AdminGroupReview>()

export function createGroupReviewColumns(teamId: string) {
  return col.columns([
    col.accessor('userName', {
      header: 'کاربر',
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{row.original.userName}</span>
          <span dir="ltr" className="text-start text-xs text-muted-foreground">
            {row.original.userEmail}
          </span>
        </div>
      ),
    }),
    col.accessor('stars', {
      header: 'امتیاز',
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium">
          <IconStarFilled className="size-3.5 text-primary" />
          <span>{formatNumber(row.original.stars)}</span>
          <span className="text-xs font-normal text-muted-foreground">
            از {formatNumber(5)}
          </span>
        </span>
      ),
    }),
    col.accessor('comment', {
      header: 'دیدگاه',
      cell: ({ row }) =>
        row.original.comment ? (
          <p className="max-w-md whitespace-pre-wrap text-sm">
            {row.original.comment}
          </p>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    }),
    col.accessor('createdAt', {
      header: 'تاریخ ثبت',
      cell: ({ cell }) => <cell.DateCell withTime />,
    }),
    col.display({
      id: 'actions',
      header: () => <span className="sr-only">عملیات</span>,
      enableHiding: false,
      cell: ({ row }) => (
        <ReviewRowActions teamId={teamId} review={row.original} />
      ),
    }),
  ])
}
