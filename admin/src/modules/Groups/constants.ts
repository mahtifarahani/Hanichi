import type { ComponentProps } from 'react'
import type { Badge } from '@bonyad/ui/badge'

import type { AdminGroupAccess } from '@/modules/API/types'

export type GroupBadgeVariant = NonNullable<
  ComponentProps<typeof Badge>['variant']
>

export const GROUP_CATEGORIES = [
  'language',
  'programming',
  'science',
  'math',
  'art',
  'business',
  'personal_growth',
  'exam',
  'other',
] as const

export type GroupCategory = (typeof GROUP_CATEGORIES)[number]

export const GROUP_CATEGORY_LABELS: Record<GroupCategory, string> = {
  language: 'زبان',
  programming: 'برنامه‌نویسی',
  science: 'علوم',
  math: 'ریاضی',
  art: 'هنر',
  business: 'کسب‌وکار',
  personal_growth: 'توسعه فردی',
  exam: 'آزمون',
  other: 'سایر',
}

export const GROUP_CATEGORY_VARIANTS: Record<GroupCategory, GroupBadgeVariant> =
  {
    language: 'secondary',
    programming: 'secondary',
    science: 'secondary',
    math: 'secondary',
    art: 'secondary',
    business: 'secondary',
    personal_growth: 'secondary',
    exam: 'secondary',
    other: 'outline',
  }

export const GROUP_ACCESSES = ['public', 'private'] as const

export const GROUP_ACCESS_LABELS: Record<AdminGroupAccess, string> = {
  public: 'عمومی',
  private: 'خصوصی',
}

export const GROUP_ACCESS_VARIANTS: Record<
  AdminGroupAccess,
  GroupBadgeVariant
> = {
  public: 'default',
  private: 'outline',
}

export const GROUP_MEMBER_ROLE_LABELS: Record<string, string> = {
  owner: 'مالک',
  manager: 'مدیر',
  member: 'عضو',
}

export const GROUP_MEMBER_ROLE_VARIANTS: Record<string, GroupBadgeVariant> = {
  owner: 'default',
  manager: 'secondary',
  member: 'outline',
}
