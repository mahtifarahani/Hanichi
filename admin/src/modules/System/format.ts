import { formatNumber } from '@bonyad/ui/lib/persian'

const BYTE_UNITS = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت', 'ترابایت']

/** Bytes as a Persian, human-readable size: `۱٫۵ گیگابایت`. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return `${formatNumber(0)} بایت`
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    BYTE_UNITS.length - 1,
  )
  const value = bytes / 1024 ** exponent
  return `${formatNumber(value, { maximumFractionDigits: exponent ? 1 : 0 })} ${BYTE_UNITS[exponent]}`
}

/** A duration in seconds as days / hours / minutes in Persian. */
export function formatDuration(seconds: number): string {
  if (seconds >= 86_400 && seconds % 86_400 === 0) {
    return `${formatNumber(seconds / 86_400)} روز`
  }
  if (seconds >= 3_600) {
    return `${formatNumber(seconds / 3_600, { maximumFractionDigits: 1 })} ساعت`
  }
  return `${formatNumber(Math.round(seconds / 60))} دقیقه`
}

/** A relative MCP URL (`/mcp/admin`) made absolute against the current origin. */
export function absoluteMcpUrl(mcpUrl: string): string {
  if (/^https?:\/\//.test(mcpUrl)) return mcpUrl
  const path = mcpUrl.startsWith('/') ? mcpUrl : `/${mcpUrl}`
  return `${window.location.origin}${path}`
}
