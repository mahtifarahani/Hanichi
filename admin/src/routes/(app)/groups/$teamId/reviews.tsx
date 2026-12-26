import { createFileRoute } from '@tanstack/react-router'

import { groupReviewsQuery } from '@/modules/Groups/api'
import { GroupReviewsPage } from '@/modules/Groups/modules/Reviews/Page'

export const Route = createFileRoute('/(app)/groups/$teamId/reviews')({
  staticData: {
    title: 'دیدگاه‌ها و امتیازها',
    tab: { order: 2 },
    hotkey: '2',
    permission: 'groups.moderate',
  },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(groupReviewsQuery(params.teamId)),
  component: GroupReviewsPage,
})
