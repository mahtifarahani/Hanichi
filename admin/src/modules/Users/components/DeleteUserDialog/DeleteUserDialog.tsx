import { createModal, FormDialog, useModal } from '@bonyad/ravand/dialog'
import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { useMutation } from '@tanstack/react-query'

import type { AdminUserSummary } from '@/modules/API/types'

import { deleteUserMutation } from '../../api'
import { deleteUserSchema } from '../../schemas'

type DeleteUserDialogProps = {
  user: AdminUserSummary
  onDeleted?: () => void
}

export const DeleteUserDialog = createModal(
  ({ user, onDeleted }: DeleteUserDialogProps) => {
    const modal = useModal()
    const remove = useMutation(deleteUserMutation(user.id))
    const form = useAppForm({
      defaultValues: { confirmEmail: '' },
      validators: { onSubmit: deleteUserSchema(user.email) },
      onSubmit: async ({ value }) => {
        await remove.mutateAsync({ confirmEmail: value.confirmEmail.trim() })
        void modal.hide()
        onDeleted?.()
      },
    })

    return (
      <FormDialog
        title="حذف کاربر"
        description={
          <>
            برای حذف دائمی حساب، ایمیل{' '}
            <bdi className="font-medium">{user.email}</bdi> را وارد کنید.
          </>
        }
      >
        <Form form={form} className="grid gap-4">
          <form.AppField name="confirmEmail">
            {(field) => (
              <field.Input
                type="email"
                dir="ltr"
                autoComplete="off"
                label="ایمیل کاربر"
                required
              />
            )}
          </form.AppField>
          <FormActions>
            <form.SubmitButton variant="destructive">
              حذف دائمی کاربر
            </form.SubmitButton>
          </FormActions>
        </Form>
      </FormDialog>
    )
  },
)
