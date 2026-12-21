import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconStack2 } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { JobsListPage } from '@/modules/Jobs/ListPage'
import { jobsSearch } from '@/modules/Jobs/schemas'

export const Route = createFileRoute('/(app)/jobs/')({
  staticData: {
    title: 'صف کارها',
    icon: IconStack2,
    permission: 'jobs.read',
    menu: { order: 8 },
    hotkey: ['G', 'J'],
  },
  validateSearch: jobsSearch,
  search: { middlewares: tableSearchMiddlewares(jobsSearch) },
  component: JobsListPage,
})
