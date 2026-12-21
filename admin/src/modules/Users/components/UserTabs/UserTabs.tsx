import { TabLayout } from '@bonyad/ravand/layouts'
import { Badge } from '@bonyad/ui/badge'
import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import {
  ADMIN_ROLE_LABELS,
  ADMIN_ROLE_VARIANTS,
} from '@/modules/Panel/permissions'

import { userQuery } from '../../api'

const route = getRouteApi('/(app)/users/$userId')

export function UserTabs() {
  const { userId } = route.useParams()
  const { data: user } = useSuspenseQuery(userQuery(userId))

  return (
    <TabLayout
      title={user.name}
      description={<bdi>{user.email}</bdi>}
      actions={
        <Badge variant={ADMIN_ROLE_VARIANTS[user.role]}>
          {ADMIN_ROLE_LABELS[user.role]}
        </Badge>
      }
    />
  )
}
