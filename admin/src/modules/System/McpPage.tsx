import { HotkeyKbd, ravandHotkeys } from '@bonyad/ravand/app'
import { showModal } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { Button } from '@bonyad/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { Skeleton } from '@bonyad/ui/skeleton'
import { IconPlus } from '@tabler/icons-react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useQuery } from '@tanstack/react-query'

import { adminMcpTokensQuery } from './api'
import { AdminMcpTokensTable } from './components/AdminMcpTokensTable/AdminMcpTokensTable'
import { CreateAdminMcpTokenDialog } from './components/CreateAdminMcpTokenDialog/CreateAdminMcpTokenDialog'
import { McpClientSetup } from './components/McpClientSetup/McpClientSetup'

/** Admin MCP tab: tokens for the dedicated /mcp/admin server and client setup snippets. */
export function SystemMcpPage() {
  const can = useCan()
  const openCreate = () => void showModal(CreateAdminMcpTokenDialog)
  useHotkey(ravandHotkeys.create, openCreate, {
    enabled: can('mcp.manage'),
    meta: { name: 'ساخت توکن جدید Admin MCP' },
  })
  const tokens = useQuery(adminMcpTokensQuery())

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>توکن‌های Admin MCP</CardTitle>
          <CardDescription>
            ایجنت‌های هوش مصنوعی با این توکن‌ها به سرور MCP اختصاصی پنل مدیریت
            متصل می‌شوند. هر توکن فقط یک بار هنگام ساخت نمایش داده می‌شود.
          </CardDescription>
          {can('mcp.manage') && (
            <CardAction>
              <Button type="button" onClick={openCreate} aria-keyshortcuts="C">
                <IconPlus data-icon="inline-start" />
                ساخت توکن جدید Admin MCP
                <HotkeyKbd hotkey={ravandHotkeys.create} aria-hidden />
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <AdminMcpTokensTable
            tokens={tokens.data?.items ?? []}
            query={tokens}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>اتصال کلاینت MCP</CardTitle>
          <CardDescription>
            پیکربندی آماده برای کلاینت‌های رایج؛ توکن واقعی خود را جایگزین مقدار
            نمونه کنید.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tokens.data ? (
            <McpClientSetup mcpUrl={tokens.data.mcpUrl || '/mcp/admin'} />
          ) : (
            <Skeleton className="h-40 w-full rounded-lg" />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
