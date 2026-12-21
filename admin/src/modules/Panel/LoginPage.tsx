import { ThemeToggle } from '@bonyad/ravand/app'
import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import * as z from 'zod'

import { ApiError } from '@/modules/API/client'

import {
  adminMeQueryKey,
  adminMeQueryOptions,
  loginMutationOptions,
  logoutMutationOptions,
} from './api'
import { clearAdminSession, setAdminSession } from './auth'

const loginRoute = getRouteApi('/login')

const loginSchema = z.object({
  email: z.email('ایمیل معتبر وارد کنید.'),
  password: z.string().min(1, 'رمز عبور الزامی است.'),
})

function normalizeRedirectTarget(raw?: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/'
  }
  if (raw === '/admin' || raw === '/admin/') {
    return '/'
  }
  if (raw.startsWith('/admin/')) {
    const stripped = raw.slice('/admin'.length)
    return stripped.startsWith('/login') ? '/' : stripped
  }
  return raw.startsWith('/login') ? '/' : raw
}

export function PanelLoginPage() {
  const search = loginRoute.useSearch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const loginMutation = useMutation(loginMutationOptions())
  const logoutMutation = useMutation(logoutMutationOptions())

  const form = useAppForm({
    defaultValues: {
      email: '',
      password: '',
    },
    validators: {
      onSubmit: loginSchema,
    },
    onSubmit: async ({ value }) => {
      await loginMutation.mutateAsync({
        email: value.email.trim(),
        password: value.password,
      })

      try {
        queryClient.removeQueries({ queryKey: adminMeQueryKey })
        const me = await queryClient.fetchQuery(adminMeQueryOptions())
        if (me.role === 'user') {
          clearAdminSession()
          await logoutMutation.mutateAsync().catch(() => undefined)
          throw new Error('این حساب کاربری دسترسی ورود به پنل مدیریت را ندارد.')
        }
        setAdminSession(me)
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
          clearAdminSession()
          await logoutMutation.mutateAsync().catch(() => undefined)
          throw new Error(
            'این حساب کاربری دسترسی ورود به پنل مدیریت را ندارد.',
            { cause: error },
          )
        }
        throw error
      }

      const target = normalizeRedirectTarget(search.redirect)
      await navigate({ href: target, replace: true })
    },
  })

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <div className="absolute top-4 end-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <img
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt="هنی‌چی"
            className="mx-auto mb-2 size-14"
          />
          <CardTitle className="text-xl">ورود به پنل مدیریت هنی‌چی</CardTitle>
          <CardDescription>
            برای دسترسی به پنل مدیریت، با حساب کاربری مجاز وارد شوید.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Form form={form} className="space-y-4">
            <form.AppField name="email">
              {(field) => (
                <field.Input
                  label="ایمیل"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  placeholder="admin@example.com"
                  required
                />
              )}
            </form.AppField>

            <form.AppField name="password">
              {(field) => (
                <field.PasswordInput
                  label="رمز عبور"
                  dir="ltr"
                  autoComplete="current-password"
                  required
                />
              )}
            </form.AppField>

            <FormActions className="pt-2">
              <form.SubmitButton className="w-full">
                ورود به پنل مدیریت
              </form.SubmitButton>
            </FormActions>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}
