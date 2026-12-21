import type { AdminPermission, AdminRole } from '@/modules/API/types'

export type { AdminPermission, AdminRole }

declare module '@bonyad/ravand/router' {
  interface Register {
    permission: AdminPermission
  }
}

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  user: 'کاربر',
  moderator: 'ناظر',
  admin: 'مدیر',
  super_admin: 'مدیر ارشد',
}

export type RoleBadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline'

export const ADMIN_ROLE_VARIANTS: Record<AdminRole, RoleBadgeVariant> = {
  user: 'outline',
  moderator: 'secondary',
  admin: 'default',
  super_admin: 'destructive',
}
