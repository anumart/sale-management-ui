import { createFileRoute, redirect } from '@tanstack/react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { meQuery } from '@/features/auth/api'
import { session } from '@/lib/session'

export const Route = createFileRoute('/login')({
  // `redirect`: the page that sent the visitor here
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  beforeLoad: async ({ context }) => {
    if (!session.isSignedIn()) return
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (!me.mustChangePassword) throw redirect({ to: '/', replace: true })
    return { forcePassword: true }
  },
  component: LoginRoute,
})

function LoginRoute() {
  const { redirect: back } = Route.useSearch()
  const { forcePassword } = Route.useRouteContext() as { forcePassword?: boolean }
  return <LoginPage redirectTo={back} forcePassword={forcePassword} />
}
