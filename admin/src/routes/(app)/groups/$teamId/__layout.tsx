import { createFileRoute } from '@tanstack/react-router'

import { groupQuery } from '@/modules/Groups/api'
import { GroupTabs } from '@/modules/Groups/components/GroupTabs/GroupTabs'

export const Route = createFileRoute('/(app)/groups/$teamId')({
  staticData: {
    title: 'جزئیات گروه',
    permission: 'groups.moderate',
  },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(groupQuery(params.teamId)),
  component: GroupTabs,
})
