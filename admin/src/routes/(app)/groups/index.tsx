import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconUsersGroup } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { GroupsListPage } from '@/modules/Groups/ListPage'
import { groupsSearch } from '@/modules/Groups/schemas'

export const Route = createFileRoute('/(app)/groups/')({
  staticData: {
    title: 'گروه‌ها',
    icon: IconUsersGroup,
    permission: 'groups.moderate',
    menu: { order: 5 },
    hotkey: ['G', 'G'],
  },
  validateSearch: groupsSearch,
  search: { middlewares: tableSearchMiddlewares(groupsSearch) },
  component: GroupsListPage,
})
