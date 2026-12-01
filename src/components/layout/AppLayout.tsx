import { Outlet, useLocation, useMatches } from '@tanstack/react-router'
import { ConfirmHost, Toaster } from '@/components/ui'
import { useCompactNav } from '@/hooks/useMediaQuery'
import { accessFor, homePath, useRole } from '@/lib/permissions'
import { NoPermission } from './NoPermission'
import { BottomBar } from './BottomBar'
import { RouteProgressBar } from './RouteProgressBar'
import { Sidebar } from './Sidebar'

/**
 * App shell: [sidebar | main], or main with a bottom bar at 900px and narrower. Pages render their own <Topbar /> + content
 * inside <Outlet />, except tabbed sections, whose top bar is rendered once by `SectionLayout` (pathless `_sections`
 * layout routes). Global hosts (confirm box, toasts, nav loading bar) are mounted once here.
 */
export function AppLayout() {
  // Only one of the two navigations is mounted: both hold open/closed state of their own
  const compact = useCompactNav()
  // Id of the route directly under the root: the page itself (params included), or a shared section layout such as
  // procurement's tabbed list pages, which then stays mounted while its child pages swap.
  const pageKey = useMatches({ select: (matches) => matches[1]?.id ?? '' })
  const role = useRole()
  const pathname = useLocation({ select: (l) => l.pathname })
  const denied = !!role && accessFor(role, pathname) === null
  return (
    <div className="flex min-h-dvh">
      <RouteProgressBar />
      {!compact && <Sidebar />}
      {/* The Topbar cancels this side padding to span the column */}
      <main className="min-w-0 flex-1 px-4 pb-8 max-nav:pb-32 sm:px-6 xl:px-8">
        {/* Keying by page remounts on navigation, replaying the entrance animation per page. */}
        <div key={pageKey} className="animate-fade-in-up">
          {denied ? <NoPermission home={homePath(role)} /> : <Outlet />}
        </div>
      </main>
      {compact && <BottomBar />}
      <ConfirmHost />
      <Toaster />
    </div>
  )
}
