import { Button } from '@bonyad/ui/button'
import { IconCheck, IconCopy, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'

type CopyState = 'idle' | 'copied' | 'failed'

const LABELS: Record<CopyState, string> = {
  idle: 'کپی',
  copied: 'کپی شد',
  failed: 'کپی نشد',
}

/** Copies `text` to the clipboard and confirms it for two seconds. */
export function CopyButton({
  text,
  label = LABELS.idle,
  variant = 'outline',
}: {
  text: string
  label?: string
  variant?: 'outline' | 'default' | 'secondary' | 'ghost'
}) {
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [state])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  const Icon =
    state === 'copied' ? IconCheck : state === 'failed' ? IconX : IconCopy

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      onClick={() => void handleCopy()}
    >
      <Icon data-icon="inline-start" />
      {state === 'idle' ? label : LABELS[state]}
    </Button>
  )
}
