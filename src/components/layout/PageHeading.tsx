import { Link } from '@tanstack/react-router'
import { useContext, type ReactNode } from 'react'
import { IconChevronRight } from '@/components/icons'
import { SectionRootContext } from './sectionContext'

export interface PageHeadingProps {
  /** Ancestor section shown before the separator, e.g. "Procurement" */
  section: string
  /** Optional middle crumb linking back to a list page, e.g. { label: 'Run Sheets', to: '/logistics/run-sheets' } */
  parent?: { label: string; to: string }
  title: string
  subtitle?: ReactNode
}

/**
 * Breadcrumb + big page title, used above the first Card on section pages. On a section's landing pages the top bar's
 * title menu already names the page, so only the subtitle is shown.
 */
export function PageHeading({ section, parent, title, subtitle }: PageHeadingProps) {
  const isSectionRoot = useContext(SectionRootContext)
  if (isSectionRoot && !parent) {
    return subtitle ? <p className="mb-5 text-control text-heading-muted">{subtitle}</p> : null
  }
  return (
    <div className="mb-6">
      <nav aria-label="เส้นทาง" className="mb-1.5 flex items-center gap-1.5 text-sm text-heading-muted [&_svg]:size-3.5">
        <span>{section}</span>
        {parent && (
          <>
            <IconChevronRight />
            <Link to={parent.to} className="hover:text-heading hover:underline">
              {parent.label}
            </Link>
          </>
        )}
        <IconChevronRight />
        <span className="font-medium text-heading">{title}</span>
      </nav>
      <h1 className="text-page font-medium tracking-tight text-heading">{title}</h1>
      {subtitle && <p className="mt-1 text-control text-heading-muted">{subtitle}</p>}
    </div>
  )
}
