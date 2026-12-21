import type { ErrorsAdapter } from '@bonyad/ravand/app'

import { ApiError } from '@/modules/API/client'

export const errors = {
  toMessage: (error) =>
    error instanceof Error ? error.message : 'خطای ناشناخته',
  toFieldErrors: (error) => {
    if (
      error instanceof ApiError &&
      error.fields &&
      Object.keys(error.fields).length > 0
    ) {
      return error.fields
    }
    return null
  },
  toStatus: (error) => (error instanceof ApiError ? error.status : undefined),
} satisfies ErrorsAdapter
