import { createFileRoute } from '@tanstack/react-router'

import { userQuery } from '@/modules/Users/api'
import { UserTabs } from '@/modules/Users/components/UserTabs/UserTabs'

export const Route = createFileRoute('/(app)/users/$userId')({
  staticData: { title: 'جزئیات کاربر', permission: 'users.read' },
  loader: ({ context, params }) =>
    context.queryClient.fetchQuery(userQuery(params.userId)),
  component: UserTabs,
})
