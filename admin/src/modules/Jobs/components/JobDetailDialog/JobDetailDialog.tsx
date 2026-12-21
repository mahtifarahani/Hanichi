import { createModal, modalDialogProps, useModal } from '@bonyad/ravand/dialog'
import { Badge } from '@bonyad/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@bonyad/ui/dialog'
import { formatDate, toPersianDigits } from '@bonyad/ui/lib/persian'
import type { ReactNode } from 'react'

import type { AdminJobItem } from '@/modules/API/types'

import { JOB_STATE_LABELS, type JobState } from '../../constants'

const stateLabel = (state: string) =>
  JOB_STATE_LABELS[state as JobState] ?? state

const dateTime = (value?: string) =>
  value ? formatDate(value, { dateStyle: 'short', timeStyle: 'medium' }) : '—'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-end text-foreground">{children}</dd>
    </div>
  )
}

/** A River job's full error and argument summary. Open with `showModal(JobDetailDialog, { job })`. */
export const JobDetailDialog = createModal(({ job }: { job: AdminJobItem }) => {
  const modal = useModal()
  const args = Object.entries(job.argsSummary ?? {})

  return (
    <Dialog {...modalDialogProps(modal)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>جزئیات کار #{toPersianDigits(job.id)}</DialogTitle>
          <DialogDescription dir="ltr" className="text-start">
            {job.kind}
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto">
          <dl className="flex flex-col gap-2">
            <Row label="صف">
              <Badge variant="outline">{job.queue}</Badge>
            </Row>
            <Row label="وضعیت">{stateLabel(job.state)}</Row>
            <Row label="تلاش‌ها">
              {toPersianDigits(`${job.attempt}/${job.maxAttempts}`)}
            </Row>
            <Row label="ایجاد">{dateTime(job.createdAt)}</Row>
            <Row label="زمان‌بندی">{dateTime(job.scheduledAt)}</Row>
            <Row label="آخرین تلاش">{dateTime(job.attemptedAt)}</Row>
            <Row label="پایان">{dateTime(job.finalizedAt)}</Row>
          </dl>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-foreground">آخرین خطا</h3>
            {job.lastError ? (
              <pre
                dir="ltr"
                className="max-h-64 overflow-auto rounded-lg border border-border bg-muted p-3 text-start font-mono text-xs whitespace-pre-wrap break-all text-destructive"
              >
                {job.lastError}
              </pre>
            ) : (
              <p className="text-sm text-muted-foreground">
                خطایی ثبت نشده است.
              </p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-foreground">
              خلاصه آرگومان‌ها
            </h3>
            {args.length ? (
              <dl
                dir="ltr"
                className="flex flex-col gap-1 rounded-lg border border-border bg-muted p-3 font-mono text-xs"
              >
                {args.map(([key, value]) => (
                  <div key={key} className="flex gap-2">
                    <dt className="shrink-0 text-muted-foreground">{key}:</dt>
                    <dd className="min-w-0 break-all text-foreground">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                آرگومانی ثبت نشده است.
              </p>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
})
