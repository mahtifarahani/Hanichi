import * as z from 'zod'

// --- Create Admin MCP token form ---

export const adminMcpTokenFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'نام توکن حداقل ۲ حرف است')
    .max(64, 'نام توکن حداکثر ۶۴ حرف است'),
  scopes: z
    .object({
      read: z.boolean(),
      moderate: z.boolean(),
      ops: z.boolean(),
      write: z.boolean(),
    })
    .refine((scopes) => Object.values(scopes).some(Boolean), {
      path: ['read'],
      message: 'حداقل یک دسترسی را انتخاب کنید',
    }),
})

export type AdminMcpTokenFormValues = z.input<typeof adminMcpTokenFormSchema>

export const emptyAdminMcpTokenForm: AdminMcpTokenFormValues = {
  name: '',
  scopes: { read: true, moderate: false, ops: false, write: false },
}
