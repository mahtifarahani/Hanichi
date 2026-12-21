import type { ApiErrorPayload } from './types'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: Record<string, string>

  constructor(options: {
    status: number
    code: string
    message: string
    fields?: Record<string, string>
  }) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.fields = options.fields
  }
}

export interface RequestOptions {
  method?: string
  json?: unknown
  signal?: AbortSignal
  query?: object
}

export function toSearchParams(obj: object): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (value === undefined || value === null || value === '') {
      continue
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          params.append(key, String(item))
        }
      }
      continue
    }
    params.set(key, String(value))
  }
  return params
}

function fallbackMessage(status: number): string {
  if (status === 401) return 'لطفاً دوباره وارد حساب کاربری خود شوید.'
  if (status === 403) return 'دسترسی به این بخش برای حساب شما مجاز نیست.'
  if (status === 404) return 'مورد درخواستی یافت نشد.'
  if (status === 429) {
    return 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.'
  }
  return 'خطایی در ارتباط با سرور رخ داد.'
}

export async function request<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', json, signal, query } = opts
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  let url = `/api${normalizedPath}`
  if (query) {
    const search = toSearchParams(query).toString()
    if (search) {
      url += (url.includes('?') ? '&' : '?') + search
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  let body: string | undefined
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  }

  const res = await fetch(url, {
    method,
    headers,
    body,
    credentials: 'include',
    signal,
  })

  if (res.status === 204) {
    return undefined as T
  }

  const text = await res.text()
  let parsed: unknown
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = undefined
    }
  }

  if (!res.ok) {
    const payload =
      parsed && typeof parsed === 'object'
        ? (parsed as ApiErrorPayload)
        : undefined
    const fields =
      payload?.fields && Object.keys(payload.fields).length > 0
        ? payload.fields
        : undefined

    throw new ApiError({
      status: res.status,
      code: payload?.code ?? `http_${res.status}`,
      message: payload?.message || fallbackMessage(res.status),
      fields,
    })
  }

  return parsed as T
}
