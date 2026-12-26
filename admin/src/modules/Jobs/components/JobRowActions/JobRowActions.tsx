import { showConfirm } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { RowAction } from '@bonyad/ravand/table'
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
    <>
      {canRetryJob(job.state) && (
        <RowAction
          label={`اجرای دوباره ${label}`}
          disabled={busy}
          onClick={() => void handleRetry()}
        >
          <IconRotateClockwise />
        </RowAction>
      )}
      {canCancelJob(job.state) && (
        <RowAction
          label={`لغو ${label}`}
          disabled={busy}
          onClick={() => void handleCancel()}
        >
          <IconPlayerStop />
        </RowAction>
      )}
      {canDeleteJob(job.state) && (
        <RowAction
          label={`حذف ${label}`}
          disabled={busy}
          onClick={() => void handleDelete()}
        >
          <IconTrash />
        </RowAction>
      )}
    </>
  )
}
