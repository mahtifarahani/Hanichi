import type { ComponentProps } from 'react'

import { CardAction } from '@bonyad/ui/card'

/**
 * `CardAction` drops below the title in narrow cards, which suits wide buttons. Icons and badges
 * are small enough to stay beside the title at every width.
 */
export function CompactCardAction({
  children,
}: Pick<ComponentProps<typeof CardAction>, 'children'>) {
  return (
    <CardAction className="col-start-2 row-span-2 row-start-1 mt-0 self-start justify-self-end">
      {children}
    </CardAction>
  )
}
