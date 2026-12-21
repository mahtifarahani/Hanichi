import { createModal, FormDialog, useModal } from '@bonyad/ravand/dialog'
import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { useMutation } from '@tanstack/react-query'

import type { AdminUserSummary } from '@/modules/API/types'
import { ADMIN_ROLE_LABELS } from '@/modules/Panel/permissions'

import { changeRoleMutation } from '../../api'
import { changeRoleSchema } from '../../schemas'

export const ChangeRoleDialog = createModal(
  ({ user }: { user: AdminUserSummary }) => {
    const modal = useModal()
    const changeRole = useMutation(changeRoleMutation(user.id))
    const form = useAppForm({
      defaultValues: { role: user.role },
      validators: { onSubmit: changeRoleSchema },
      onSubmit: async ({ value }) => {
        await changeRole.mutateAsync(value)
        void modal.hide()
      },
    })

    return (
      <FormDialog
        title="تغییر نقش"
        description={`نقش جدید ${user.name} را انتخاب کنید.`}
      >
        <Form form={form} className="grid gap-4">
          <form.AppField name="role">
            {(field) => (
              <field.Select
                label="نقش کاربر"
                options={ADMIN_ROLE_LABELS}
                required
              />
            )}
          </form.AppField>
          <FormActions>
            <form.SubmitButton>ذخیرهٔ نقش</form.SubmitButton>
          </FormActions>
        </Form>
      </FormDialog>
    )
  },
)
