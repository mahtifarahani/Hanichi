import { createModal, modalDialogProps, useModal } from '@bonyad/ravand/dialog'
import { Badge } from '@bonyad/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@bonyad/ui/dialog'
import { formatDate } from '@bonyad/ui/lib/persian'
import type { ReactNode } from 'react'

import type { AdminAuditLogItem } from '@/modules/API/types'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-all text-end text-foreground">{children}</dd>
    </div>
  )
}

function Ltr({ value }: { value?: string }) {
  return value ? <span dir="ltr">{value}</span> : <span>—</span>
}

/** One audit entry: actor, target, request metadata and its JSON details. */
export const AuditDetailDialog = createModal(
  ({ log }: { log: AdminAuditLogItem }) => {
    const modal = useModal()
    const details = JSON.stringify(log.details ?? {}, null, 2)

    return (
      <Dialog {...modalDialogProps(modal)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>جزئیات رویداد ممیزی</DialogTitle>
            <DialogDescription>
              {formatDate(log.createdAt, {
                dateStyle: 'medium',
                timeStyle: 'medium',
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto">
            <dl className="flex flex-col gap-2">
              <Row label="انجام‌دهنده">{log.actorLabel || '—'}</Row>
              <Row label="اقدام">
                <Badge variant="outline" dir="ltr">
                  {log.action}
                </Badge>
              </Row>
              <Row label="هدف">
                <Ltr
                  value={
                    log.targetId
                      ? `${log.targetType}:${log.targetId}`
                      : log.targetType
                  }
                />
              </Row>
              <Row label="IP">
                <Ltr value={log.ip} />
              </Row>
              <Row label="شناسه درخواست">
                <Ltr value={log.requestId} />
              </Row>
              <Row label="مرورگر / کلاینت">
                <Ltr value={log.userAgent} />
              </Row>
            </dl>

            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium text-foreground">
                جزئیات (JSON)
              </h3>
              <pre
                dir="ltr"
                className="max-h-80 overflow-auto rounded-lg border border-border bg-muted p-3 text-start font-mono text-xs whitespace-pre-wrap break-all text-foreground"
              >
                {details}
              </pre>
            </section>
          </div>
        </DialogContent>
      </Dialog>
    )
  },
)
