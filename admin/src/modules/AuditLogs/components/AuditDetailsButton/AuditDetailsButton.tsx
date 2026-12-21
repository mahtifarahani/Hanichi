import { showModal } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { IconFileSearch } from '@tabler/icons-react'

import type { AdminAuditLogItem } from '@/modules/API/types'

import { AuditDetailDialog } from '../AuditDetailDialog/AuditDetailDialog'

/** Opens the audit entry's details dialog. */
export function AuditDetailsButton({ log }: { log: AdminAuditLogItem }) {
  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => void showModal(AuditDetailDialog, { log })}
      >
        <IconFileSearch data-icon="inline-start" />
        جزئیات
      </Button>
    </div>
  )
}
