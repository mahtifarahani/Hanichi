type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export const JOB_STATES = [
  'available',
  'scheduled',
  'pending',
  'running',
  'retryable',
  'completed',
  'cancelled',
  'discarded',
] as const

export type JobState = (typeof JOB_STATES)[number]

export const JOB_STATE_LABELS: Record<JobState, string> = {
  available: 'آماده اجرا',
  scheduled: 'زمان‌بندی‌شده',
  pending: 'معلق',
  running: 'در حال اجرا',
  retryable: 'در انتظار تلاش مجدد',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
  discarded: 'کنارگذاشته‌شده',
}

export const JOB_STATE_VARIANTS: Record<JobState, BadgeVariant> = {
  available: 'outline',
  scheduled: 'outline',
  pending: 'outline',
  running: 'default',
  retryable: 'secondary',
  completed: 'secondary',
  cancelled: 'outline',
  discarded: 'destructive',
}

const RETRYABLE_STATES: readonly string[] = [
  'retryable',
  'discarded',
  'cancelled',
  'completed',
]
const CANCELLABLE_STATES: readonly string[] = [
  'available',
  'scheduled',
  'pending',
  'running',
  'retryable',
]
const FINALIZED_STATES: readonly string[] = [
  'completed',
  'cancelled',
  'discarded',
]

export const canRetryJob = (state: string) => RETRYABLE_STATES.includes(state)
export const canCancelJob = (state: string) =>
  CANCELLABLE_STATES.includes(state)
export const canDeleteJob = (state: string) => FINALIZED_STATES.includes(state)

export const QUEUE_COUNT_LABELS = {
  available: 'آماده',
  running: 'در حال اجرا',
  retryable: 'تلاش مجدد',
  discarded: 'کنارگذاشته',
  completed: 'تکمیل‌شده',
} as const
