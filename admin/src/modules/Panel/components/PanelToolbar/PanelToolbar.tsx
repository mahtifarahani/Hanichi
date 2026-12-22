import { ThemeToggle } from '@bonyad/ravand/app'
import { showModal } from '@bonyad/ravand/dialog'
import { CommandPalette } from '@bonyad/ravand/layouts'
import { useCan } from '@bonyad/ravand/router'
import { Badge } from '@bonyad/ui/badge'
import { Button } from '@bonyad/ui/button'
import { CommandGroup, CommandItem } from '@bonyad/ui/command'
import {
  IconHome,
  IconKey,
  IconLogout,
  IconSpeakerphone,
} from '@tabler/icons-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'

import { CreateAnnouncementDialog } from '@/modules/Announcements/components/CreateAnnouncementDialog/CreateAnnouncementDialog'
import { CreateAdminMcpTokenDialog } from '@/modules/System/components/CreateAdminMcpTokenDialog/CreateAdminMcpTokenDialog'

import { adminMeQueryKey, logoutMutationOptions } from '../../api'
import { clearAdminSession, useAdminSession } from '../../auth'
import { ADMIN_ROLE_LABELS, ADMIN_ROLE_VARIANTS } from '../../permissions'

const appHomeUrl = import.meta.env.DEV ? 'http://localhost:5173/' : '/'

export function PanelToolbar() {
  const { me } = useAdminSession()
  const can = useCan()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const logoutMutation = useMutation(logoutMutationOptions())

  async function handleLogout() {
    try {
      await logoutMutation.mutateAsync()
    } finally {
      clearAdminSession()
      queryClient.removeQueries({ queryKey: adminMeQueryKey })
      await navigate({ to: '/login', replace: true })
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
      <CommandPalette>
        {(run) => (
          <CommandGroup heading="عملیات سریع پنل">
            {can('announcements.send') && (
              <CommandItem
                value="ارسال اعلان جدید announcement broadcast"
                keywords={['اعلان', 'ارسال', 'announcement', 'broadcast']}
                onSelect={() =>
                  run(() => void showModal(CreateAnnouncementDialog))
                }
              >
                <IconSpeakerphone aria-hidden />
                <span>ارسال اعلان جدید</span>
              </CommandItem>
            )}
            {can('mcp.manage') && (
              <CommandItem
                value="ساخت توکن جدید Admin MCP token"
                keywords={['mcp', 'token', 'توکن', 'ادمین']}
                onSelect={() =>
                  run(() => void showModal(CreateAdminMcpTokenDialog))
                }
              >
                <IconKey aria-hidden />
                <span>ساخت توکن جدید Admin MCP</span>
              </CommandItem>
            )}
            <CommandItem
              value="بازگشت به هنی‌چی home app"
              keywords={['هنی‌چی', 'خانه', 'home', 'app']}
              onSelect={() =>
                run(() => {
                  window.location.assign(appHomeUrl)
                })
              }
            >
              <IconHome aria-hidden />
              <span>بازگشت به هنی‌چی</span>
            </CommandItem>
          </CommandGroup>
        )}
      </CommandPalette>

      <Button
        variant="ghost"
        size="sm"
        className="max-[359px]:hidden"
        nativeButton={false}
        render={<a href={appHomeUrl} aria-label="بازگشت به هنی‌چی" />}
      >
        <IconHome className="size-4" />
        <span className="hidden sm:inline">بازگشت به هنی‌چی</span>
      </Button>

      <ThemeToggle />

      {me ? (
        <div className="flex items-center gap-2 border-s border-border ps-2">
          <span className="hidden text-sm font-medium text-foreground md:inline">
            {me.name}
          </span>
          <Badge
            variant={ADMIN_ROLE_VARIANTS[me.role]}
            className="hidden sm:inline-flex"
          >
            {ADMIN_ROLE_LABELS[me.role]}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="خروج"
            disabled={logoutMutation.isPending}
            onClick={() => {
              void handleLogout()
            }}
          >
            <IconLogout className="size-4" />
            <span className="hidden sm:inline">خروج</span>
          </Button>
        </div>
      ) : null}
    </div>
  )
}
