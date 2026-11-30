import { Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SectionMenu } from './SectionMenu'
import { SectionRootContext } from './sectionContext'
import { Topbar } from './Topbar'

export interface Section<V extends string> {
  value: V
  label: string
  /** One line under the label in the title menu */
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
  /** Section name shown above the page title in the top bar */
  title: string
  sections: Section<V>[]
}

/**
 * Shell for a group of sub pages (Procurement, Logistics, Production…), used as a pathless layout route.
 * The top bar lives here instead of in each page, so it stays mounted while the sub pages swap.
 */
export function SectionLayout<V extends string>({ title, sections }: SectionLayoutProps<V>) {
  const navigate = useNavigate()
  const pathname = useLocation({ select: (l) => l.pathname })
  const active = sectionFromPath(sections, pathname)

  const isRoot = sections.some((s) => s.path === pathname)

  const select = (value: V) => {
    const target = sections.find((s) => s.value === value)!
    if (pathname !== target.path) navigate({ to: target.path })
  }

  return (
    <>
      <Topbar menu={<SectionMenu title={title} sections={sections} value={active} onSelect={select} isHeading={isRoot} />} />
      <SectionRootContext value={isRoot}>
        {/* Only the page under the bar replays the entrance animation */}
        <div key={pathname} className="animate-fade-in-up">
          <Outlet />
        </div>
      </SectionRootContext>
    </>
  )
}
