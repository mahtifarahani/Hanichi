import { HotkeyKbd, ravandHotkeys } from '@bonyad/ravand/app'
import { showModal } from '@bonyad/ravand/dialog'
import { PageLayout } from '@bonyad/ravand/layouts'
import { useCan } from '@bonyad/ravand/router'
import { useAppTable, useTableSearch } from '@bonyad/ravand/table'
import { Button } from '@bonyad/ui/button'
import { IconPlus } from '@tabler/icons-react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { announcementsQuery } from './api'
import { announcementColumns } from './components/AnnouncementsTable/columns'
import { CreateAnnouncementDialog } from './components/CreateAnnouncementDialog/CreateAnnouncementDialog'
import { announcementsSearch } from './schemas'

const route = getRouteApi('/(app)/announcements/')

export function AnnouncementsListPage() {
  const can = useCan()
  const search = route.useSearch()
  const openCreate = () => void showModal(CreateAnnouncementDialog)
  useHotkey(ravandHotkeys.create, openCreate, {
    enabled: can('announcements.send'),
    meta: { name: 'ارسال اعلان جدید' },
  })
  const announcements = useQuery({
    ...announcementsQuery(search),
    placeholderData: keepPreviousData,
  })

  const table = useAppTable({
    ...useTableSearch(route, announcementsSearch),
    columns: announcementColumns,
    data: announcements.data?.items ?? [],
    rowCount: announcements.data?.total,
  })

  return (
    <PageLayout
      description="تاریخچه اعلان‌های ارسال‌شده به کاربران و ارسال اعلان جدید."
      actions={
        can('announcements.send') && (
          <Button type="button" onClick={openCreate} aria-keyshortcuts="C">
            <IconPlus data-icon="inline-start" />
            ارسال اعلان جدید
            <HotkeyKbd hotkey={ravandHotkeys.create} aria-hidden />
          </Button>
        )
      }
    >
      <table.AppTable>
        <div className="flex flex-col gap-4">
          <table.DataTableToolbar />
          <table.DataTable
            query={announcements}
            emptyTitle="هنوز اعلانی ارسال نشده است."
          />
          <table.DataTablePagination />
        </div>
      </table.AppTable>
    </PageLayout>
  )
}
