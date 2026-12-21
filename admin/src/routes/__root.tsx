import type { RavandRouterContext } from '@bonyad/ravand/router'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'

import { PanelProvider } from '@/modules/Panel/components/PanelProvider/PanelProvider'

export const Route = createRootRouteWithContext<RavandRouterContext>()({
  component: () => (
    <PanelProvider>
      <Outlet />
    </PanelProvider>
  ),
})
