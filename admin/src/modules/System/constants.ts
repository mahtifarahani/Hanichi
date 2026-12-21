import type { AdminMcpScope } from '@/modules/API/types'

export const ADMIN_MCP_SCOPES = [
  'read',
  'moderate',
  'ops',
  'write',
] as const satisfies readonly AdminMcpScope[]

export const ADMIN_MCP_SCOPE_META: Record<
  AdminMcpScope,
  { label: string; description: string }
> = {
  read: {
    label: 'خواندن',
    description: 'مشاهده آمار، کاربران، پروژه‌ها، گروه‌ها، صف‌ها و گزارش ممیزی',
  },
  moderate: {
    label: 'نظارت محتوا',
    description: 'حذف و بازگردانی دیدگاه‌ها',
  },
  ops: {
    label: 'مدیریت صف و منابع',
    description: 'اجرای دوباره، لغو کارها و توقف یا ادامه صف‌ها و منابع',
  },
  write: {
    label: 'تعلیق، نشست‌ها و اعلان‌ها',
    description: 'تعلیق یا رفع تعلیق کاربران، خاتمه نشست‌ها و ارسال اعلان',
  },
}

export const ADMIN_MCP_TOKEN_PLACEHOLDER = '<ADMIN_MCP_TOKEN>'

export const ADMIN_MCP_SERVER_NAME = 'hanichi-admin'
