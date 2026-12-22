import { useCan } from '@bonyad/ravand/router'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatNumber } from '@bonyad/ui/lib/persian'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@bonyad/ui/table'
import { IconChevronLeft, IconSparkles } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import type { AdminOverview, AiTier } from '@/modules/API/types'
import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

const tiers: { id: AiTier; label: string; dotClass: string }[] = [
  { id: 'strong', label: 'قوی', dotClass: 'bg-primary' },
  { id: 'medium', label: 'متوسط', dotClass: 'bg-chart-2' },
  { id: 'weak', label: 'سبک', dotClass: 'bg-chart-3' },
]

export function AiToday({ usage }: { usage: AdminOverview['aiToday'] }) {
  const can = useCan()
  const totals = tiers.reduce(
    (acc, { id }) => ({
      requests: acc.requests + usage[id].requests,
      tokensIn: acc.tokensIn + usage[id].tokensIn,
      tokensOut: acc.tokensOut + usage[id].tokensOut,
    }),
    { requests: 0, tokensIn: 0, tokensOut: 0 },
  )

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader>
        <CardTitle>مصرف امروز هوش مصنوعی</CardTitle>
        <CardDescription>درخواست‌ها و توکن‌ها به تفکیک سطح مدل</CardDescription>
        <CompactCardAction>
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <IconSparkles aria-hidden="true" className="size-5" />
          </span>
        </CompactCardAction>
      </CardHeader>
      <CardContent className="flex-1 space-y-4">
        <dl className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">کل درخواست‌ها</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums">
              {formatNumber(totals.requests)}
            </dd>
          </div>
          <div className="rounded-lg bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">توکن ورودی</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums">
              {formatNumber(totals.tokensIn, { notation: 'compact' })}
            </dd>
          </div>
          <div className="rounded-lg bg-muted/50 px-2.5 py-2">
            <dt className="text-xs text-muted-foreground">توکن خروجی</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums">
              {formatNumber(totals.tokensOut, { notation: 'compact' })}
            </dd>
          </div>
        </dl>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>سطح</TableHead>
              <TableHead>درخواست</TableHead>
              <TableHead>ورودی</TableHead>
              <TableHead>خروجی</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tiers.map(({ id, label, dotClass }) => (
              <TableRow key={id}>
                <TableCell className="font-medium">
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${dotClass}`}
                    />
                    {label}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(usage[id].requests)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(usage[id].tokensIn)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(usage[id].tokensOut)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      {can('ai.read') && (
        <CardFooter className="border-t pt-3">
          <Link
            to="/ai"
            className="inline-flex w-full items-center justify-between text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <span>جزئیات مصرف و پیکربندی هوش مصنوعی</span>
            <IconChevronLeft aria-hidden="true" className="size-4" />
          </Link>
        </CardFooter>
      )}
    </Card>
  )
}
