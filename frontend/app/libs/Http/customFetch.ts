import type {Error as ApiErrorBody} from '@API/Proxy/types';

/** Thrown for every non-2xx response so TanStack Query lands in its error state. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, body?: Partial<ApiErrorBody>) {
    const code = body?.code ?? 'unknown';
    const message =
      status === 409 && code === 'awaiting_agent'
        ? 'این کار منتظر مدل متصل از طریق MCP است'
        : (body?.message ?? `HTTP ${status}`);
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = body?.fields;
  }
}

const NO_BODY = new Set([204, 205, 304]);

/** orval mutator: every generated endpoint goes through here. */
export const customFetch = async <T>(url: string, options: RequestInit): Promise<T> => {
  let reqOptions = options;
  // Avoid sending `Content-Type: application/json` with an empty body on optional-body POSTs,
  // which makes the OpenAPI validator reject the request with EOF.
  if (options.body === undefined && options.headers) {
    const headers = new Headers(options.headers);
    if (headers.get('Content-Type')?.toLowerCase().includes('application/json')) {
      headers.delete('Content-Type');
      reqOptions = {...options, headers};
    }
  }
  const res = await fetch(url, {credentials: 'same-origin', ...reqOptions});
  const body = NO_BODY.has(res.status) ? undefined : await res.json().catch(() => undefined);

  if (!res.ok) throw new ApiError(res.status, body);

  return {data: body, status: res.status, headers: res.headers} as T;
};

/** Picked up by orval as the error type of every generated hook. */
export type ErrorType<_Body> = ApiError;
