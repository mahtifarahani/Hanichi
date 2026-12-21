import { showConfirm } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { IconKeyOff } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminMcpTokenItem } from '@/modules/API/types'

import { revokeMcpToken } from '../../api'

/** Revokes a user's MCP token after a confirmation. */
export function McpTokenRowActions({ token }: { token: AdminMcpTokenItem }) {
  const revoke = useMutation(revokeMcpToken())

  async function handleRevoke() {
    const confirmed = await showConfirm({
      title: 'ابطال توکن MCP',
      description: `توکن «${token.name}» متعلق به ${token.userEmail} باطل شود؟ ابزارهای متصل با این توکن دیگر به حساب کاربر دسترسی نخواهند داشت.`,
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
