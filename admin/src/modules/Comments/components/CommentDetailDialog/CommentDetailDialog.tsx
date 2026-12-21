import {
  createModal,
  modalDialogProps,
  showConfirm,
  useModal,
} from '@bonyad/ravand/dialog'
import { Badge } from '@bonyad/ui/badge'
import { Button } from '@bonyad/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@bonyad/ui/dialog'
import { formatDate } from '@bonyad/ui/lib/persian'
import { IconCheck, IconRestore, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminCommentItem } from '@/modules/API/types'

import { restoreCommentMutation, softDeleteCommentMutation } from '../../api'
import {
  COMMENT_KIND_LABELS,
  COMMENT_KIND_VARIANTS,
  COMMENT_VISIBILITY_LABELS,
} from '../../constants'

export interface CommentDetailDialogProps {
  comment: AdminCommentItem
}

export const CommentDetailDialog = createModal<CommentDetailDialogProps>(
  ({ comment }) => {
    const modal = useModal()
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
      try {
        await softDelete.mutateAsync(comment.id)
        void modal.hide()
      } catch {
        // Error toast is handled by the global query client adapter.
      }
    }

    const handleRestore = async () => {
      const confirmed = await showConfirm({
        title: 'بازیابی دیدگاه',
        description: 'این دیدگاه دوباره برای کاربران نمایش داده شود؟',
        confirmLabel: 'بازیابی',
      })
      if (!confirmed) return
      try {
        await restore.mutateAsync(comment.id)
        void modal.hide()
      } catch {
        // Error toast is handled by the global query client adapter.
      }
    }

    return (
      <Dialog {...modalDialogProps(modal)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>متن کامل {COMMENT_KIND_LABELS[comment.kind]}</span>
              <Badge variant={COMMENT_KIND_VARIANTS[comment.kind]}>
                {COMMENT_KIND_LABELS[comment.kind]}
              </Badge>
              <Badge variant={isDeleted ? 'destructive' : 'outline'}>
                {isDeleted ? 'حذف‌شده' : 'فعال'}
              </Badge>
              {comment.resolved && (
                <Badge variant="secondary">
                  <IconCheck data-icon="inline-start" />
                  حل‌شده
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{comment.authorName}</span>
              <span dir="ltr" className="text-xs">
                ({comment.authorEmail})
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-2">
              {comment.teamName && (
                <div>
                  <dt className="text-muted-foreground">گروه</dt>
                  <dd className="mt-0.5 font-medium">{comment.teamName}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted-foreground">پروژه</dt>
                <dd className="mt-0.5 font-medium">{comment.projectTitle}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">گام</dt>
                <dd className="mt-0.5 font-medium">{comment.stepTitle}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">نمایش</dt>
                <dd className="mt-0.5 font-medium">
                  {COMMENT_VISIBILITY_LABELS[comment.visibility] ??
                    comment.visibility}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">تاریخ ثبت</dt>
                <dd className="mt-0.5 font-medium">
                  {formatDate(comment.createdAt, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </dd>
              </div>
              {comment.deletedAt && (
                <div>
                  <dt className="text-muted-foreground">تاریخ حذف</dt>
                  <dd className="mt-0.5 font-medium text-destructive">
                    {formatDate(comment.deletedAt, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </dd>
                </div>
              )}
            </dl>

            <div className="max-h-72 overflow-y-auto rounded-lg border bg-muted/40 p-4 text-sm leading-relaxed whitespace-pre-wrap break-words">
              {comment.body}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => void modal.hide()}
            >
              بستن
            </Button>
            {isDeleted ? (
              <Button
                type="button"
                disabled={restore.isPending}
                onClick={() => void handleRestore()}
              >
                <IconRestore data-icon="inline-start" />
                بازیابی دیدگاه
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                disabled={softDelete.isPending}
                onClick={() => void handleSoftDelete()}
              >
                <IconTrash data-icon="inline-start" />
                حذف دیدگاه
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  },
)
