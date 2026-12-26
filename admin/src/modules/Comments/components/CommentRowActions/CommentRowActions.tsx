import { showConfirm, showModal } from '@bonyad/ravand/dialog'
import { RowAction } from '@bonyad/ravand/table'
import { IconEye, IconRestore, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminCommentItem } from '@/modules/API/types'

import { restoreCommentMutation, softDeleteCommentMutation } from '../../api'
import { CommentDetailDialog } from '../CommentDetailDialog'

export interface CommentRowActionsProps {
  comment: AdminCommentItem
}

export function CommentRowActions({ comment }: CommentRowActionsProps) {
  const softDelete = useMutation(softDeleteCommentMutation())
  const restore = useMutation(restoreCommentMutation())
  const isDeleted = Boolean(comment.deletedAt)

  const handleSoftDelete = async () => {
    const confirmed = await showConfirm({
      title: 'حذف دیدگاه',
      description:
        'این دیدگاه و پاسخ‌های آن از دید کاربران پنهان می‌شوند. ادامه می‌دهید؟',
      confirmLabel: 'حذف دیدگاه',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    await softDelete.mutateAsync(comment.id).catch(() => undefined)
  }

  const handleRestore = async () => {
    const confirmed = await showConfirm({
      title: 'بازیابی دیدگاه',
      description: 'این دیدگاه دوباره برای کاربران نمایش داده شود؟',
      confirmLabel: 'بازیابی',
    })
    if (!confirmed) return
    await restore.mutateAsync(comment.id).catch(() => undefined)
  }

  return (
    <>
      <RowAction
        label="مشاهده متن کامل دیدگاه"
        onClick={() => void showModal(CommentDetailDialog, { comment })}
      >
        <IconEye />
      </RowAction>

      {isDeleted ? (
        <RowAction
          label="بازیابی دیدگاه"
          disabled={restore.isPending}
          onClick={() => void handleRestore()}
        >
          <IconRestore />
        </RowAction>
      ) : (
        <RowAction
          color="destructive"
          label="حذف دیدگاه"
          disabled={softDelete.isPending}
          onClick={() => void handleSoftDelete()}
        >
          <IconTrash />
        </RowAction>
      )}
    </>
  )
}
