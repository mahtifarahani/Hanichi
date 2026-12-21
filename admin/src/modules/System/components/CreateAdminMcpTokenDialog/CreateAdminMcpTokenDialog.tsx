import {
  createModal,
  FormDialog,
  showModal,
  useModal,
} from '@bonyad/ravand/dialog'
import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { FieldGroup, FieldLegend, FieldSet } from '@bonyad/ui/field'
import { useMutation } from '@tanstack/react-query'

import { createAdminMcpToken } from '../../api'
import { ADMIN_MCP_SCOPE_META, ADMIN_MCP_SCOPES } from '../../constants'
import { adminMcpTokenFormSchema, emptyAdminMcpTokenForm } from '../../schemas'
import { AdminMcpSecretDialog } from '../AdminMcpSecretDialog/AdminMcpSecretDialog'

/** Name + scopes for a new Admin MCP token; on success shows its secret once. */
export const CreateAdminMcpTokenDialog = createModal(() => {
  const modal = useModal()
  const create = useMutation(createAdminMcpToken())
  const form = useAppForm({
    defaultValues: emptyAdminMcpTokenForm,
    validators: { onChange: adminMcpTokenFormSchema },
    onSubmit: async ({ value }) => {
      const parsed = adminMcpTokenFormSchema.parse(value)
      const created = await create.mutateAsync({
        name: parsed.name,
        scopes: ADMIN_MCP_SCOPES.filter((scope) => parsed.scopes[scope]),
      })
      void modal.hide()
      void showModal(AdminMcpSecretDialog, {
        secret: created.secret,
        mcpUrl: created.mcpUrl,
      })
    },
  })

  return (
    <FormDialog
      title="ساخت توکن جدید Admin MCP"
      description="این توکن به ایجنت‌های هوش مصنوعی اجازه می‌دهد با دسترسی‌های انتخاب‌شده و به نام شما از ابزارهای پنل مدیریت استفاده کنند."
    >
      <Form form={form} className="flex flex-col gap-6">
        <FieldGroup>
          <form.AppField name="name">
            {(field) => (
              <field.Input
                label="نام توکن"
                placeholder="مثلاً Claude Code لپ‌تاپ کاری"
                autoComplete="off"
              />
            )}
          </form.AppField>
          <FieldSet>
            <FieldLegend>دسترسی‌ها</FieldLegend>
            {ADMIN_MCP_SCOPES.map((scope) => (
              <form.AppField key={scope} name={`scopes.${scope}`}>
                {(field) => (
                  <field.Checkbox
                    label={ADMIN_MCP_SCOPE_META[scope].label}
                    description={ADMIN_MCP_SCOPE_META[scope].description}
                  />
                )}
              </form.AppField>
            ))}
          </FieldSet>
        </FieldGroup>
        <FormActions>
          <form.SubmitButton>ساخت توکن</form.SubmitButton>
        </FormActions>
      </Form>
    </FormDialog>
  )
})
