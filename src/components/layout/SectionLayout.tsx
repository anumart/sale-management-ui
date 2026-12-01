import { Outlet, useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { accessFor, useRole } from '@/lib/permissions'
import { SectionRootContext } from './sectionContext'
import { Topbar } from './Topbar'

export interface Section<V extends string> {
  value: V
  label: string
  /** One line describing the page */
  description: string
  icon: ReactNode
  /** Landing path of the page; also the prefix that marks it active (e.g. a run-sheet detail page under run sheets) */
  path: string
}

/** Longest section path that prefixes the URL wins; falls back to the first section. */
export function sectionFromPath<V extends string>(sections: Section<V>[], pathname: string): V {
  const hit = sections
    .filter((s) => pathname === s.path || pathname.startsWith(`${s.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0]
  return (hit ?? sections[0]).value
}

export interface SectionLayoutProps<V extends string> {
  /** Section name, the first crumb of the top bar */
  title: string
  sections: Section<V>[]
}

/**
 * Shell for a group of sub pages (Procurement, Logistics, Production…), used as a pathless layout route.
 * The top bar lives here instead of in each page, so it stays mounted while the sub pages swap.
 */
export function SectionLayout<V extends string>({ title, sections: all }: SectionLayoutProps<V>) {
  const pathname = useLocation({ select: (l) => l.pathname })
  const role = useRole()
  // Only the pages this role may open are listed
  const allowed = role ? all.filter((s) => accessFor(role, s.path)) : all
  const sections = allowed.length ? allowed : all
  const active = sectionFromPath(sections, pathname)

  const isRoot = sections.some((s) => s.path === pathname)

  return (
    <>
      <Topbar section={{ title, page: sections.find((s) => s.value === active)!, isRoot }} />
      <SectionRootContext value={isRoot}>
        {/* Only the page under the bar replays the entrance animation */}
        <div key={pathname} className="animate-fade-in-up">
          <Outlet />
        </div>
      </SectionRootContext>
    </>
  )
}
