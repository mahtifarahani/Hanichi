import { createModal, FormDialog, useModal } from '@bonyad/ravand/dialog'
import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { useMutation } from '@tanstack/react-query'

import type { AdminUserSummary } from '@/modules/API/types'

import { suspendUserMutation } from '../../api'
import { suspendUserSchema } from '../../schemas'

export const SuspendUserDialog = createModal(
  ({ user }: { user: AdminUserSummary }) => {
    const modal = useModal()
    const suspend = useMutation(suspendUserMutation(user.id))
    const form = useAppForm({
      defaultValues: { reason: '', revokeMcpTokens: false, cancelJobs: false },
      validators: { onSubmit: suspendUserSchema },
      onSubmit: async ({ value }) => {
        await suspend.mutateAsync({ ...value, reason: value.reason.trim() })
        void modal.hide()
      },
    })

    return (
      <FormDialog
        title="تعلیق حساب کاربر"
        description={`دسترسی ${user.name} به حساب کاربری تعلیق می‌شود.`}
      >
        <Form form={form} className="grid gap-4">
          <form.AppField name="reason">
            {(field) => <field.Textarea label="دلیل تعلیق" required />}
          </form.AppField>
          <form.AppField name="revokeMcpTokens">
            {(field) => <field.Switch label="لغو توکن‌های MCP" />}
          </form.AppField>
          <form.AppField name="cancelJobs">
            {(field) => <field.Switch label="لغو کارهای در صف" />}
          </form.AppField>
          <FormActions>
            <form.SubmitButton variant="destructive">
              تعلیق حساب
            </form.SubmitButton>
          </FormActions>
        </Form>
      </FormDialog>
    )
  },
)
