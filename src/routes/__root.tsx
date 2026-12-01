import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, redirect, useMatches } from '@tanstack/react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toaster } from '@/components/ui'
import { env } from '@/config/env'
import { meQuery } from '@/features/auth/api'
import { homePath } from '@/lib/permissions'
import { session } from '@/lib/session'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  // Every page but the login page needs a signed-in user
  beforeLoad: async ({ location, context }) => {
    if (location.pathname === '/login') return
    if (!env.skipLogin && !session.isSignedIn()) {
      throw redirect({ to: '/login', search: location.href === '/' ? {} : { redirect: location.href }, replace: true })
    }
    const me = await context.queryClient.ensureQueryData(meQuery)
    // A temporary password must be replaced before anything else
    if (me.mustChangePassword) throw redirect({ to: '/login', replace: true })
    // Drivers and production staff have no dashboard: send them to their own first page
    if (location.pathname === '/' && homePath(me.role) !== '/') throw redirect({ to: homePath(me.role), replace: true })
  },
  component: Root,
  notFoundComponent: () => <p className="p-10 text-muted">ไม่พบหน้านี้</p>,
})

/** The login page stands alone; every other page sits in the app shell */
function Root() {
  const bare = useMatches({ select: (matches) => matches[1]?.routeId === '/login' })
  if (!bare) return <AppLayout />
  return (
    <>
      <Outlet />
      <Toaster />
    </>
  )
}
