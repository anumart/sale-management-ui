import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, redirect, useMatches } from '@tanstack/react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toaster } from '@/components/ui'
import { env } from '@/config/env'
import { session } from '@/lib/session'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  // Every page but the login page needs a signed-in user
  beforeLoad: ({ location }) => {
    if (!env.skipLogin && location.pathname !== '/login' && !session.isSignedIn()) {
      throw redirect({ to: '/login', search: location.href === '/' ? {} : { redirect: location.href }, replace: true })
    }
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
