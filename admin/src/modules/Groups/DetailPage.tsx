import { showConfirm } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatDate, formatNumber } from '@bonyad/ui/lib/persian'
import {
  IconFolder,
  IconKey,
  IconRefresh,
  IconStarFilled,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'

import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

import {
  deleteGroupMutation,
  groupQuery,
  regenerateGroupCodeMutation,
} from './api'
import { GroupForm } from './components/GroupForm/GroupForm'
import { GroupMembersTable } from './components/GroupMembersTable/GroupMembersTable'
import { toGroupFormValues } from './schemas'

const route = getRouteApi('/(app)/groups/$teamId/')

export function GroupDetailPage() {
  const { teamId } = route.useParams()
  const navigate = useNavigate()
  const { data: group } = useSuspenseQuery(groupQuery(teamId))
  const regenerateCode = useMutation(regenerateGroupCodeMutation())
  const deleteGroup = useMutation(deleteGroupMutation())

  const handleRegenerateCode = async () => {
    const confirmed = await showConfirm({
      title: 'تولید کد عضویت جدید',
      description: `کد عضویت فعلی گروه «${group.name}» باطل شده و کد جدیدی صادر می‌شود. ادامه می‌دهید؟`,
      confirmLabel: 'تولید کد جدید',
    })
    if (!confirmed) return
    await regenerateCode.mutateAsync(group.id).catch(() => undefined)
  }

  const handleDeleteGroup = async () => {
    const confirmed = await showConfirm({
      title: 'حذف گروه',
      description: `گروه «${group.name}» به همراه اعضا، پروژه‌های گروهی و دیدگاه‌ها به صورت کامل حذف می‌شود. این عملیات برگشت‌پذیر نیست.`,
      confirmLabel: 'حذف گروه',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    try {
      await deleteGroup.mutateAsync(group.id)
      await navigate({ to: '/groups' })
    } catch {
      // Error toast is handled by the global query client adapter.
    }
  }

  const formKey = `${group.id}:${group.name}:${group.category}:${group.access}:${group.description ?? ''}`

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <IconKey className="size-4" />
              کد عضویت
            </CardDescription>
            <CompactCardAction>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="تولید کد عضویت جدید"
                title="تولید کد عضویت جدید"
                disabled={regenerateCode.isPending}
                onClick={() => void handleRegenerateCode()}
              >
                <IconRefresh />
              </Button>
            </CompactCardAction>
            <CardTitle>
              <span dir="ltr" className="inline-block font-mono text-lg">
                {group.code}
              </span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <IconUsers className="size-4" />
              تعداد اعضا
            </CardDescription>
            <CardTitle className="text-2xl">
              {formatNumber(group.memberCount)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <IconFolder className="size-4" />
              پروژه‌های گروه
            </CardDescription>
            <CardTitle className="text-2xl">
              {formatNumber(group.projectCount)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <IconUserPlus className="size-4" />
              درخواست‌های عضویت
            </CardDescription>
            <CardTitle className="text-2xl">
              {formatNumber(group.pendingJoinRequests)}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <IconStarFilled className="size-4 text-primary" />
              میانگین امتیاز
            </CardDescription>
            <CardTitle className="text-2xl">
              {group.ratingCount > 0 ? (
                <span className="inline-flex items-baseline gap-1.5">
                  <span>
                    {formatNumber(group.avgRating, {
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    ({formatNumber(group.ratingCount)} رأی)
                  </span>
                </span>
              ) : (
                <span className="text-base font-normal text-muted-foreground">
                  بدون امتیاز
                </span>
              )}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>تنظیمات گروه</CardTitle>
          <CardDescription>
            ویرایش نام، دسته‌بندی، نوع دسترسی و توضیحات گروه.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GroupForm
            key={formKey}
            teamId={group.id}
            initialValues={toGroupFormValues(group)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            اعضای گروه ({formatNumber(group.members.length)})
          </CardTitle>
          <CardDescription>
            مشاهده اعضا، انتقال مالکیت گروه و حذف اعضای غیرمالک.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GroupMembersTable teamId={group.id} members={group.members} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            پروژه‌های گروه ({formatNumber(group.projects.length)})
          </CardTitle>
          <CardDescription>پروژه‌های یادگیری متصل به این گروه.</CardDescription>
        </CardHeader>
        <CardContent>
          {group.projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              پروژه‌ای در این گروه ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {group.projects.map((project) => (
                <li
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                >
                  <span className="font-medium">{project.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(project.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">حذف گروه</CardTitle>
          <CardDescription>
            حذف گروه غیرقابل بازگشت است و تمامی عضویت‌ها و دیدگاه‌های گروه را حذف
            می‌کند.
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteGroup.isPending}
              onClick={() => void handleDeleteGroup()}
            >
              <IconTrash data-icon="inline-start" />
              حذف گروه
            </Button>
          </CardAction>
        </CardHeader>
      </Card>
    </div>
  )
}
