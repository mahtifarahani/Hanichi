import { showConfirm, showModal } from '@bonyad/ravand/dialog'
import { RowAction } from '@bonyad/ravand/table'
import { IconEye, IconKey, IconPencil, IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import type { AdminGroupSummary } from '@/modules/API/types'

import { deleteGroupMutation, regenerateGroupCodeMutation } from '../../api'
import { EditGroupDialog } from '../EditGroupDialog'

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
    <>
      <RowAction
        label={`مشاهده ${group.name}`}
        render={<Link to="/groups/$teamId" params={{ teamId: group.id }} />}
      >
        <IconEye />
      </RowAction>

      <RowAction
        label={`ویرایش ${group.name}`}
        onClick={() =>
          void showModal(EditGroupDialog, {
            teamId: group.id,
            groupName: group.name,
          })
        }
      >
        <IconPencil />
      </RowAction>

      <RowAction
        label={`تولید کد جدید برای ${group.name}`}
        disabled={regenerateCode.isPending}
        onClick={() => void handleRegenerateCode()}
      >
        <IconKey />
      </RowAction>

      <RowAction
        color="destructive"
        label={`حذف ${group.name}`}
        disabled={deleteGroup.isPending}
        onClick={() => void handleDelete()}
      >
        <IconTrash />
      </RowAction>
    </>
  )
}
