import { showConfirm } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { Button } from '@bonyad/ui/button'
import { toPersianDigits } from '@bonyad/ui/lib/persian'
import {
  IconPlayerStop,
  IconRotateClockwise,
  IconTrash,
} from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminJobItem } from '@/modules/API/types'

import { cancelJob, deleteJob, retryJob } from '../../api'
import { canCancelJob, canDeleteJob, canRetryJob } from '../../constants'

/** Retry / cancel / delete a River job, each after a confirmation. Only for jobs.manage. */
export function JobRowActions({ job }: { job: AdminJobItem }) {
  const can = useCan()
  const retry = useMutation(retryJob())
  const cancel = useMutation(cancelJob())
  const remove = useMutation(deleteJob())

  if (!can('jobs.manage')) return null

  const label = `${job.kind} #${toPersianDigits(job.id)}`
  const busy = retry.isPending || cancel.isPending || remove.isPending

  async function handleRetry() {
    const confirmed = await showConfirm({
      title: 'اجرای دوباره کار',
      description: `کار ${label} دوباره در صف قرار گیرد؟`,
      confirmLabel: 'اجرای دوباره',
    })
    if (confirmed) retry.mutate(job.id)
  }

  async function handleCancel() {
    const confirmed = await showConfirm({
      title: 'لغو کار',
      description: `کار ${label} لغو شود؟ اگر در حال اجرا باشد، کارگر آن را متوقف می‌کند.`,
      confirmLabel: 'لغو کار',
      confirmVariant: 'destructive',
    })
    if (confirmed) cancel.mutate(job.id)
  }

  async function handleDelete() {
    const confirmed = await showConfirm({
      title: 'حذف کار',
      description: `کار پایان‌یافته ${label} برای همیشه حذف شود؟`,
      confirmLabel: 'حذف',
      confirmVariant: 'destructive',
    })
    if (confirmed) remove.mutate(job.id)
  }

  return (
    <div className="flex justify-end gap-1">
      {canRetryJob(job.state) && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`اجرای دوباره ${label}`}
          title="اجرای دوباره"
          disabled={busy}
          onClick={() => void handleRetry()}
        >
          <IconRotateClockwise />
        </Button>
      )}
      {canCancelJob(job.state) && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`لغو ${label}`}
          title="لغو"
          disabled={busy}
          onClick={() => void handleCancel()}
        >
          <IconPlayerStop />
        </Button>
      )}
      {canDeleteJob(job.state) && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`حذف ${label}`}
          title="حذف"
          disabled={busy}
          onClick={() => void handleDelete()}
        >
          <IconTrash />
        </Button>
      )}
    </div>
  )
}
