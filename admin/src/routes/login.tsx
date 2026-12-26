import { createFileRoute, redirect } from '@tanstack/react-router'
import * as z from 'zod'

import { ensureAdminSession } from '@/modules/Panel/auth'
import { PanelLoginPage } from '@/modules/Panel/modules/Login/Page'

const loginSearchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ context }) => {
    const me = await ensureAdminSession(context.queryClient)
    if (me) {
      throw redirect({ to: '/' })
    }
  },
  component: PanelLoginPage,
})
