import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconUsers } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { UsersListPage } from '@/modules/Users/ListPage'
import { usersSearch } from '@/modules/Users/schemas'

export const Route = createFileRoute('/(app)/users/')({
  staticData: {
    title: 'کاربران',
    icon: IconUsers,
    permission: 'users.read',
    menu: { order: 2 },
    hotkey: ['G', 'U'],
  },
  validateSearch: usersSearch,
  search: { middlewares: tableSearchMiddlewares(usersSearch) },
  component: UsersListPage,
})
