import { showConfirm } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { IconKeyOff } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminPanelMcpToken } from '@/modules/API/types'

import { revokeAdminMcpToken } from '../../api'

/** Revokes an Admin MCP token after a confirmation. */
export function AdminMcpTokenRowActions({
  token,
}: {
  token: AdminPanelMcpToken
}) {
  const revoke = useMutation(revokeAdminMcpToken())

  async function handleRevoke() {
    const confirmed = await showConfirm({
      title: 'ابطال توکن Admin MCP',
      description: `توکن «${token.name}» (${token.prefix}…) باطل شود؟ ایجنت‌هایی که از آن استفاده می‌کنند فوراً دسترسی خود به پنل مدیریت را از دست می‌دهند.`,
      confirmLabel: 'ابطال توکن',
      confirmVariant: 'destructive',
    })
    if (confirmed) revoke.mutate(token.id)
  }

  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={revoke.isPending}
        onClick={() => void handleRevoke()}
      >
        <IconKeyOff data-icon="inline-start" />
        ابطال
      </Button>
    </div>
  )
}
