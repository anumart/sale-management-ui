import { createFileRoute, redirect } from '@tanstack/react-router'
import { LoginPage } from '@/features/auth/LoginPage'
import { session } from '@/lib/session'

export const Route = createFileRoute('/login')({
  // `redirect`: the page that sent the visitor here
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  beforeLoad: () => {
    if (session.isSignedIn()) throw redirect({ to: '/', replace: true })
  },
  component: LoginRoute,
})

function LoginRoute() {
  const { redirect: back } = Route.useSearch()
  return <LoginPage redirectTo={back} />
}
