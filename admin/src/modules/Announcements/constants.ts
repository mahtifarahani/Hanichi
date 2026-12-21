import type { ComponentProps } from 'react'
import type { Badge } from '@bonyad/ui/badge'

import type { AdminAnnouncementAudience, AdminRole } from '@/modules/API/types'

export type AnnouncementBadgeVariant = NonNullable<
  ComponentProps<typeof Badge>['variant']
>

export const ANNOUNCEMENT_AUDIENCES = ['all', 'role', 'group'] as const

export const ANNOUNCEMENT_AUDIENCE_LABELS: Record<
  AdminAnnouncementAudience,
  string
> = {
  all: 'همه کاربران',
  role: 'نقش خاص',
  group: 'اعضای یک گروه',
}

export const ANNOUNCEMENT_AUDIENCE_VARIANTS: Record<
  AdminAnnouncementAudience,
  AnnouncementBadgeVariant
> = {
  all: 'default',
  role: 'secondary',
  group: 'outline',
}

export const TARGET_ROLES: readonly AdminRole[] = [
  'user',
  'moderator',
  'admin',
  'super_admin',
]
