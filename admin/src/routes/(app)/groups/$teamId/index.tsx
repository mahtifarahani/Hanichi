import { createFileRoute } from '@tanstack/react-router'

import { GroupDetailPage } from '@/modules/Groups/modules/Detail/Page'

export const Route = createFileRoute('/(app)/groups/$teamId/')({
  staticData: {
    title: 'اطلاعات و اعضا',
    tab: { order: 1 },
    hotkey: '1',
    permission: 'groups.moderate',
  },
  component: GroupDetailPage,
})
