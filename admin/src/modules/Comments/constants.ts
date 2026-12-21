import type { ComponentProps } from 'react'
import type { Badge } from '@bonyad/ui/badge'

import type { AdminCommentKind } from '@/modules/API/types'

export type CommentBadgeVariant = NonNullable<
  ComponentProps<typeof Badge>['variant']
>

export const COMMENT_KINDS = ['comment', 'question'] as const

export const COMMENT_KIND_LABELS: Record<AdminCommentKind, string> = {
  comment: 'دیدگاه',
  question: 'پرسش',
}

export const COMMENT_KIND_VARIANTS: Record<
  AdminCommentKind,
  CommentBadgeVariant
> = {
  comment: 'secondary',
  question: 'default',
}

export const COMMENT_VISIBILITY_LABELS: Record<string, string> = {
  public: 'عمومی',
  team: 'گروهی',
  private: 'خصوصی',
}
