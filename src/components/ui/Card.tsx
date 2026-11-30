import { Children, cloneElement, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { HeadingText } from './SectionHeading'

export interface CardProps extends ComponentProps<'section'> {
  /** Keep the title inside the panel: for a card that is one item or one tool of a page, not a section of it. */
  inset?: boolean
}

/**
 * Glass content card (DESIGN.md §6.3). When it opens with a `CardHeader`, the title goes above the panel
 * on the page background (§4.3), and a panel that holds a table disappears so the table is the only box.
 * `className` always styles the outer element.
 */
export function Card({ inset, className, children, ...props }: CardProps) {
  const [first, ...rest] = Children.toArray(children)
  if (!inset && isValidElement<CardHeaderProps>(first) && first.type === CardHeader) {
    return (
      <section className={cn('flex min-w-0 flex-col', className)} {...props}>
        {cloneElement(first, { className: cn('mb-3.5', first.props.className) })}
        <div className="card-body grow">{rest}</div>
      </section>
    )
  }
  return (
    <section className={cn('min-w-0 rounded-card glass p-6 shadow-card xl:p-7', className)} {...props}>
      {children}
    </section>
  )
}

export interface CardHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Right side: a "See All" link, a toolbar, buttons… */
  action?: ReactNode
  className?: string
}

/** Title row of a `Card`, with the same look as `SectionHeading` (DESIGN.md §4.3). A lone action button spans phones. */
export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <header className={cn('mb-5 flex flex-wrap items-start justify-between gap-4 max-sm:[&>button]:w-full', className)}>
      <HeadingText title={title} subtitle={subtitle} />
      {action}
    </header>
  )
}

/** Primary text link used for "See All" / "See Detail". */
export function CardLink({ className, ...props }: ComponentProps<'a'>) {
  return <a className={cn('text-control font-medium text-primary-fg transition-colors hover:text-primary-fg-hover', className)} {...props} />
}
