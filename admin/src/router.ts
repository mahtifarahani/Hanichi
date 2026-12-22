import { createQueryClient } from '@bonyad/ravand/app'
import { ErrorPage, NotFoundPage, PendingPage } from '@bonyad/ravand/router'
import { createRouter } from '@tanstack/react-router'

import { panelAuth } from '@/modules/Panel/auth'
import { errors } from '@/modules/Panel/errors'
import { routeTree } from '@/routeTree.gen'

export const queryClient = createQueryClient({ errors })

export const router = createRouter({
  routeTree,
  basepath: '/admin',
  context: { queryClient, auth: panelAuth },
  defaultPreloadStaleTime: 0,
  // The page scrolls inside `MainLayout`, not in the window.
  scrollRestoration: true,
  scrollToTopSelectors: ['[data-slot="main-content"]'],
  defaultPendingComponent: PendingPage,
  defaultErrorComponent: ErrorPage,
  defaultNotFoundComponent: NotFoundPage,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
