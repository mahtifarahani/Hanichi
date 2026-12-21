import { showModal } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { IconAlertCircle, IconInfoCircle } from '@tabler/icons-react'

import type { AdminJobItem } from '@/modules/API/types'

import { JobDetailDialog } from '../JobDetailDialog/JobDetailDialog'

/** The first line of a job's last error; opens the full error and args in JobDetailDialog. */
export function JobErrorPreview({ job }: { job: AdminJobItem }) {
  const open = () => void showModal(JobDetailDialog, { job })

  if (!job.lastError) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={open}>
        <IconInfoCircle data-icon="inline-start" />
        جزئیات
      </Button>
    )
  }

  const firstLine = job.lastError.split('\n', 1)[0]

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="max-w-72 justify-start text-destructive"
      title={firstLine}
      onClick={open}
    >
      <IconAlertCircle data-icon="inline-start" />
      <span dir="ltr" className="truncate">
        {firstLine}
      </span>
    </Button>
  )
}
