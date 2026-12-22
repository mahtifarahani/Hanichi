import { MainLayout, MainLayoutError } from '@bonyad/ravand/layouts'
import { guard } from '@bonyad/ravand/router'
import { createFileRoute } from '@tanstack/react-router'

import { ensureAdminSession } from '@/modules/Panel/auth'
import { PanelBrand } from '@/modules/Panel/components/PanelBrand/PanelBrand'
import { PanelToolbar } from '@/modules/Panel/components/PanelToolbar/PanelToolbar'

export const Route = createFileRoute('/(app)')({
  beforeLoad: async (ctx) => {
    await ensureAdminSession(ctx.context.queryClient)
    guard()(ctx)
  },
  component: () => (
    <MainLayout
      brand={<PanelBrand />}
      toolbar={<PanelToolbar />}
      bottomNavigation
    />
  ),
  errorComponent: (props) => (
    <MainLayoutError
      {...props}
      brand={<PanelBrand />}
      toolbar={<PanelToolbar />}
      bottomNavigation
    />
  ),
})
