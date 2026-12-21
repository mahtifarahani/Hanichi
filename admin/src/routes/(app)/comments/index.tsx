import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconMessageReport } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { CommentsListPage } from '@/modules/Comments/ListPage'
import { commentsSearch } from '@/modules/Comments/schemas'

export const Route = createFileRoute('/(app)/comments/')({
  staticData: {
    title: 'نظارت دیدگاه‌ها',
    icon: IconMessageReport,
    permission: 'content.moderate',
    menu: { order: 6 },
    hotkey: ['G', 'C'],
  },
  validateSearch: commentsSearch,
  search: { middlewares: tableSearchMiddlewares(commentsSearch) },
  component: CommentsListPage,
})
