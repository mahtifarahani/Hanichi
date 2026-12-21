import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconFileAlert } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { sourcesSearch } from '@/modules/Sources/schemas'
import { SourcesListPage } from '@/modules/Sources/ListPage'

export const Route = createFileRoute('/(app)/sources/')({
  staticData: {
    title: 'صف منابع',
    icon: IconFileAlert,
    permission: 'sources.retry',
    menu: { order: 4 },
    hotkey: ['G', 'S'],
  },
  validateSearch: sourcesSearch,
  search: { middlewares: tableSearchMiddlewares(sourcesSearch) },
  component: SourcesListPage,
})
