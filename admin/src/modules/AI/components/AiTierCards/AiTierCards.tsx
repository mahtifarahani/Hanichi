import { Alert, AlertDescription, AlertTitle } from '@bonyad/ui/alert'
import { Badge } from '@bonyad/ui/badge'
import { Button } from '@bonyad/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { Skeleton } from '@bonyad/ui/skeleton'
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'

import type { AdminAiTierConfig } from '@/modules/API/types'
import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

import { aiConfigQuery } from '../../api'
import { AI_TIER_LABELS, AI_TIERS } from '../../constants'

function TierRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium text-foreground" dir="ltr">
        {value || '—'}
      </dd>
    </div>
  )
}

function TierCard({ tier }: { tier: AdminAiTierConfig }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>مدل {AI_TIER_LABELS[tier.tier]}</CardTitle>
        <CardDescription>
          پیش‌فرض سرور برای سطح «{AI_TIER_LABELS[tier.tier]}»
        </CardDescription>
        <CompactCardAction>
          <Badge variant={tier.configured ? 'default' : 'outline'}>
            {tier.configured ? 'پیکربندی‌شده' : 'پیکربندی‌نشده'}
          </Badge>
        </CompactCardAction>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-2">
          <TierRow label="ارائه‌دهنده" value={tier.provider} />
          <TierRow label="مدل" value={tier.model} />
          <TierRow label="میزبان API" value={tier.baseUrlHost} />
          <div className="flex items-center justify-between gap-3 text-sm">
            <dt className="text-muted-foreground">سقف روزانه</dt>
            <dd className="font-medium text-foreground">
              {tier.dailyLimit > 0
                ? `${formatNumber(tier.dailyLimit)} درخواست`
                : 'نامحدود'}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

/** Read-only server default AI tiers (strong / medium / weak). API keys are never shown. */
export function AiTierCards() {
  const config = useQuery(aiConfigQuery())

  if (config.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {AI_TIERS.map((tier) => (
          <Skeleton key={tier} className="h-48 w-full rounded-xl" />
        ))}
      </div>
    )
  }

  if (config.isError) {
    return (
      <Alert variant="destructive">
        <IconAlertTriangle />
        <AlertTitle>دریافت پیکربندی AI ناموفق بود</AlertTitle>
        <AlertDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void config.refetch()}
          >
            <IconRefresh data-icon="inline-start" />
            تلاش دوباره
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const tiers = AI_TIERS.map(
    (tier) =>
      config.data.tiers.find((item) => item.tier === tier) ?? {
        tier,
        configured: false,
        dailyLimit: 0,
      },
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 md:grid-cols-3">
        {tiers.map((tier) => (
          <TierCard key={tier.tier} tier={tier} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {config.data.allowPrivateBaseUrl
          ? 'استفاده از آدرس‌های خصوصی شبکه برای API مدل‌ها مجاز است.'
          : 'آدرس‌های خصوصی شبکه برای API مدل‌ها مسدود هستند.'}{' '}
        کلیدهای API هرگز در پنل نمایش داده نمی‌شوند.
      </p>
    </div>
  )
}
