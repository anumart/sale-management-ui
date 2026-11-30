import { useContext, useLayoutEffect, type ReactNode } from 'react'
import { useUiStore } from '@/stores/uiStore'
import { SectionRootContext } from './sectionContext'

export interface PageHeadingProps {
  /** Optional link back to a list page, e.g. { label: 'ใบวิ่งรถ', to: '/logistics/run-sheets' }; shown in the top bar's breadcrumb */
  parent?: { label: string; to: string }
  /** Module name; the top bar already shows it */
  section: string
  title: string
  subtitle?: ReactNode
  /** The page draws its own title block: only feed the breadcrumb */
  hideTitle?: boolean
}

/**
 * Big page title above the first Card of a section page; it also hands the title and parent to the top bar's breadcrumb.
 * On a section's landing pages the breadcrumb already names the page, so only the subtitle is shown.
 */
export function PageHeading({ parent, title, subtitle, hideTitle }: PageHeadingProps) {
  const isSectionRoot = useContext(SectionRootContext)
  const setCrumb = useUiStore((s) => s.setCrumb)
  const parentLabel = parent?.label
  const parentTo = parent?.to

  useLayoutEffect(() => {
    setCrumb({ title, parent: parentLabel && parentTo ? { label: parentLabel, to: parentTo } : undefined })
    return () => setCrumb(null)
  }, [setCrumb, title, parentLabel, parentTo])

  if (hideTitle) return null
  if (isSectionRoot && !parent) {
    return subtitle ? <p className="mb-5 text-control text-heading-muted">{subtitle}</p> : null
  }
  return (
    <div className="mb-6">
      <h1 className="text-page font-semibold tracking-tight text-heading">{title}</h1>
      {subtitle && <p className="mt-1 text-control text-heading-muted">{subtitle}</p>}
    </div>
  )
}
