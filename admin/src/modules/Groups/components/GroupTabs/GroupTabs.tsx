import { TabLayout } from '@bonyad/ravand/layouts'
import { Badge } from '@bonyad/ui/badge'
import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { groupQuery } from '../../api'
import {
  GROUP_ACCESS_LABELS,
  GROUP_ACCESS_VARIANTS,
  GROUP_CATEGORY_LABELS,
  type GroupCategory,
} from '../../constants'

const route = getRouteApi('/(app)/groups/$teamId')

export function GroupTabs() {
  const { teamId } = route.useParams()
  const { data: group } = useSuspenseQuery(groupQuery(teamId))

  const categoryLabel =
    GROUP_CATEGORY_LABELS[group.category as GroupCategory] ?? group.category

  return (
    <TabLayout
      title={group.name}
      description={
        <span className="inline-flex flex-wrap items-center gap-2">
          <span>{categoryLabel}</span>
          <Badge variant={GROUP_ACCESS_VARIANTS[group.access]}>
            {GROUP_ACCESS_LABELS[group.access]}
          </Badge>
          {group.ownerName && <span>مالک: {group.ownerName}</span>}
        </span>
      }
    />
  )
}
