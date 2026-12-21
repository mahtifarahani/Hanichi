import { ConfirmButton } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { IconRefresh } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminSourceItem } from '@/modules/API/types'

import { retrySourceMutation } from '../../api'

export function RetrySourceButton({ source }: { source: AdminSourceItem }) {
  const can = useCan()
  const retry = useMutation(retrySourceMutation(source))
  if (source.status !== 'failed' || !can('sources.retry')) return null

  return (
    <ConfirmButton
      variant="outline"
      size="sm"
      title="پردازش دوبارهٔ منبع"
      description="منبع خطادار دوباره به صف پردازش اضافه می‌شود."
      confirmLabel="پردازش دوباره"
      onConfirm={() => retry.mutateAsync()}
    >
      <IconRefresh data-icon="inline-start" />
      تلاش دوباره
    </ConfirmButton>
  )
}
