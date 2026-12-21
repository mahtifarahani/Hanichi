import type { AdminAgentJobStatus, AiTier } from '@/modules/API/types'

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export const AI_TIERS: readonly AiTier[] = ['strong', 'medium', 'weak']

export const AI_TIER_LABELS: Record<AiTier, string> = {
  strong: 'قوی',
  medium: 'متوسط',
  weak: 'سبک',
}

export const AI_TIER_VARIANTS: Record<AiTier, BadgeVariant> = {
  strong: 'default',
  medium: 'secondary',
  weak: 'outline',
}

export const AI_USAGE_DAYS = ['7', '30', '90'] as const

export type AiUsageDays = (typeof AI_USAGE_DAYS)[number]

export const AGENT_JOB_STATUSES = [
  'pending',
  'claimed',
  'done',
  'expired',
] as const satisfies readonly AdminAgentJobStatus[]

export const AGENT_JOB_STATUS_LABELS: Record<AdminAgentJobStatus, string> = {
  pending: 'در انتظار',
  claimed: 'برداشته‌شده',
  done: 'انجام‌شده',
  expired: 'منقضی',
}

export const AGENT_JOB_STATUS_VARIANTS: Record<
  AdminAgentJobStatus,
  BadgeVariant
> = {
  pending: 'secondary',
  claimed: 'default',
  done: 'outline',
  expired: 'destructive',
}

export const MCP_SCOPE_LABELS: Record<string, string> = {
  read: 'خواندن',
  write: 'نوشتن',
  generate: 'تولید محتوا',
}
