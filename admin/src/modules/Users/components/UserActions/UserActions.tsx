import { showConfirm, showModal } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { Button } from '@bonyad/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bonyad/ui/dropdown-menu'
import {
  IconDots,
  IconEye,
  IconShield,
  IconTrash,
  IconUserCheck,
  IconUserOff,
} from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'

import type { AdminUserSummary } from '@/modules/API/types'
import { useAdminSession } from '@/modules/Panel/auth'

import { unsuspendUserMutation } from '../../api'
import { ChangeRoleDialog } from '../ChangeRoleDialog/ChangeRoleDialog'
import { DeleteUserDialog } from '../DeleteUserDialog/DeleteUserDialog'
import { SuspendUserDialog } from '../SuspendUserDialog/SuspendUserDialog'

export function UserActions({
  user,
  inDetail = false,
}: {
  user: AdminUserSummary
  inDetail?: boolean
}) {
  const can = useCan()
  const { me } = useAdminSession()
  const navigate = useNavigate()
  const unsuspend = useMutation(unsuspendUserMutation(user.id))
  const isOtherUser = me?.id !== user.id
  const canChangeRole = isOtherUser && can('users.roles')
  const canSuspend =
    isOtherUser &&
    can('users.suspend') &&
    (me?.role === 'super_admin' ||
      user.role === 'user' ||
      user.role === 'moderator')
  const canDelete = isOtherUser && can('users.delete')
  const suspensionLabel = user.suspendedAt ? 'رفع تعلیق' : 'تعلیق'
  const SuspensionIcon = user.suspendedAt ? IconUserCheck : IconUserOff

  async function toggleSuspension() {
    if (!user.suspendedAt) {
      void showModal(SuspendUserDialog, { user })
      return
    }
    const confirmed = await showConfirm({
      title: 'رفع تعلیق حساب',
      description: `آیا دسترسی ${user.name} به حساب دوباره فعال شود؟`,
      confirmLabel: 'رفع تعلیق',
    })
    if (confirmed) unsuspend.mutate()
  }

  function changeRole() {
    void showModal(ChangeRoleDialog, { user })
  }

  function deleteUser() {
    void showModal(DeleteUserDialog, {
      user,
      onDeleted: inDetail
        ? () => void navigate({ to: '/users', replace: true })
        : undefined,
    })
  }

  if (inDetail) {
    return (
      <div className="flex flex-wrap gap-2">
        {canChangeRole && (
          <Button variant="outline" onClick={changeRole}>
            <IconShield data-icon="inline-start" />
            تغییر نقش
          </Button>
        )}
        {canSuspend && (
          <Button
            variant="outline"
            disabled={unsuspend.isPending}
            onClick={() => void toggleSuspension()}
          >
            <SuspensionIcon data-icon="inline-start" />
            {suspensionLabel}
          </Button>
        )}
        {canDelete && (
          <Button variant="destructive" onClick={deleteUser}>
            <IconTrash data-icon="inline-start" />
            حذف کاربر
          </Button>
        )}
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`عملیات ${user.name}`}
          />
        }
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          render={<Link to="/users/$userId" params={{ userId: user.id }} />}
        >
          <IconEye />
          مشاهده جزئیات
        </DropdownMenuItem>
        {canChangeRole && (
          <DropdownMenuItem onClick={changeRole}>
            <IconShield />
            تغییر نقش
          </DropdownMenuItem>
        )}
        {canSuspend && (
          <DropdownMenuItem
            disabled={unsuspend.isPending}
            onClick={() => void toggleSuspension()}
          >
            <SuspensionIcon />
            {suspensionLabel}
          </DropdownMenuItem>
        )}
        {canDelete && (
          <DropdownMenuItem variant="destructive" onClick={deleteUser}>
            <IconTrash />
            حذف کاربر
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
