import { showConfirm, showModal } from '@bonyad/ravand/dialog'
import { Button, buttonVariants } from '@bonyad/ui/button'
import { IconEye, IconKey, IconPencil, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import type { AdminGroupSummary } from '@/modules/API/types'

import { deleteGroupMutation, regenerateGroupCodeMutation } from '../../api'
import { EditGroupDialog } from '../EditGroupDialog/EditGroupDialog'

export interface GroupRowActionsProps {
  group: AdminGroupSummary
}

export function GroupRowActions({ group }: GroupRowActionsProps) {
  const regenerateCode = useMutation(regenerateGroupCodeMutation())
  const deleteGroup = useMutation(deleteGroupMutation())

  const handleRegenerateCode = async () => {
    const confirmed = await showConfirm({
      title: 'تولید کد عضویت جدید',
      description: `کد عضویت فعلی گروه «${group.name}» باطل شده و کد جدیدی صادر می‌شود. ادامه می‌دهید؟`,
      confirmLabel: 'تولید کد جدید',
    })
    if (!confirmed) return
    await regenerateCode.mutateAsync(group.id).catch(() => undefined)
  }

  const handleDelete = async () => {
    const confirmed = await showConfirm({
      title: 'حذف گروه',
      description: `گروه «${group.name}» و تمامی اعضا و داده‌های مرتبط با آن حذف می‌شوند. این عملیات برگشت‌پذیر نیست.`,
      confirmLabel: 'حذف گروه',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    await deleteGroup.mutateAsync(group.id).catch(() => undefined)
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        to="/groups/$teamId"
        params={{ teamId: group.id }}
        className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
        aria-label={`مشاهده ${group.name}`}
        title="مشاهده جزئیات"
      >
        <IconEye />
      </Link>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`ویرایش ${group.name}`}
        title="ویرایش گروه"
        onClick={() =>
          void showModal(EditGroupDialog, {
            teamId: group.id,
            groupName: group.name,
          })
        }
      >
        <IconPencil />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`تولید کد جدید برای ${group.name}`}
        title="تولید کد عضویت جدید"
        disabled={regenerateCode.isPending}
        onClick={() => void handleRegenerateCode()}
      >
        <IconKey />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`حذف ${group.name}`}
        title="حذف گروه"
        disabled={deleteGroup.isPending}
        onClick={() => void handleDelete()}
      >
        <IconTrash className="text-destructive" />
      </Button>
    </div>
  )
}
