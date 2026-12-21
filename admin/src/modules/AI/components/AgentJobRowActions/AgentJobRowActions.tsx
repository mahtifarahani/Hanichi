import { showConfirm } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { IconClockX } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminAgentJobItem } from '@/modules/API/types'

import { expireAgentJob } from '../../api'

/** Expires an open (pending / claimed) agent job after a confirmation. */
export function AgentJobRowActions({ job }: { job: AdminAgentJobItem }) {
  const expire = useMutation(expireAgentJob())

  if (job.status !== 'pending' && job.status !== 'claimed') return null

  async function handleExpire() {
    const confirmed = await showConfirm({
      title: 'منقضی کردن کار ایجنت',
      description: `کار «${job.title}» منقضی شود؟ ایجنت متصل دیگر نمی‌تواند نتیجه آن را ارسال کند.`,
      confirmLabel: 'منقضی کن',
      confirmVariant: 'destructive',
    })
    if (confirmed) expire.mutate(job.id)
  }

  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={expire.isPending}
        onClick={() => void handleExpire()}
      >
        <IconClockX data-icon="inline-start" />
        انقضا
      </Button>
    </div>
  )
}
