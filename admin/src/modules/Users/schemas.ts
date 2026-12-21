import { dateRange, tableSearch } from '@bonyad/ravand/table'
import { z } from 'zod'

import { ADMIN_ROLE_LABELS } from '@/modules/Panel/permissions'

export const userStatusLabels = {
  active: 'فعال',
  suspended: 'معلق',
}

const adminRole = z.enum(['user', 'moderator', 'admin', 'super_admin'])

export const usersSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'نام، ایمیل یا شناسه' }),
    role: adminRole
      .optional()
      .meta({ label: 'نقش', options: ADMIN_ROLE_LABELS }),
    status: z
      .enum(['active', 'suspended'])
      .optional()
      .meta({ label: 'وضعیت', options: userStatusLabels }),
    onboarded: z.boolean().optional().meta({ label: 'راه‌اندازی حساب' }),
    createdAt: dateRange().optional().meta({ label: 'تاریخ عضویت' }),
  },
  sort: ['createdAt', 'lastLoginAt', 'name'],
  defaultSort: '-createdAt',
})

export type UsersSearch = z.infer<typeof usersSearch>

export const suspendUserSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'دلیل تعلیق را وارد کنید.')
    .max(500, 'دلیل تعلیق حداکثر ۵۰۰ نویسه است.'),
  revokeMcpTokens: z.boolean(),
  cancelJobs: z.boolean(),
})

export const changeRoleSchema = z.object({ role: adminRole })

export const deleteUserSchema = (email: string) =>
  z.object({
    confirmEmail: z
      .string()
      .refine(
        (value) => value.trim() === email,
        'ایمیل واردشده با ایمیل کاربر یکسان نیست.',
      ),
  })

export const userProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'نام را وارد کنید.')
      .max(80, 'نام حداکثر ۸۰ نویسه است.'),
    handle: z
      .string()
      .trim()
      .refine(
        (value) => !value || /^[a-z0-9_]{3,30}$/.test(value),
        'شناسه باید ۳ تا ۳۰ نویسه از حروف کوچک لاتین، عدد یا زیرخط باشد.',
      ),
    bio: z.string().trim().max(160, 'توضیحات حداکثر ۱۶۰ نویسه است.'),
    profileShared: z.boolean(),
  })
  .refine(
    ({ handle, profileShared }) => !profileShared || Boolean(handle.trim()),
    {
      path: ['handle'],
      message: 'برای عمومی کردن نمایه، شناسهٔ کاربری لازم است.',
    },
  )
