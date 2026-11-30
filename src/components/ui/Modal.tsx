import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from '@/components/icons'
import { cn } from '@/lib/cn'

export type ModalTone = 'primary' | 'danger' | 'success' | 'warning' | 'info' | 'accent'

const toneClass: Record<ModalTone, string> = {
  primary: 'bg-primary-soft text-primary-fg',
  danger: 'bg-danger-bg text-danger-fg',
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
  info: 'bg-info-bg text-info-fg',
  accent: 'bg-accent-soft text-accent-dark',
}

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Icon shown in a tinted tile above the title */
  icon?: ReactNode
  tone?: ModalTone
  /** Center icon, text and footer — use for confirmations and results */
  centered?: boolean
  footer?: ReactNode
  children?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Disable closing via backdrop / Esc (e.g. while saving) */
  dismissible?: boolean
}

const sizes = { sm: 'max-w-md', md: 'max-w-[45rem]', lg: 'max-w-3xl', xl: 'max-w-5xl' }

/** Mounted dialogs, oldest first. Only the top open one answers Esc, and the page scroll lock is shared. */
const stack: { open: () => boolean }[] = []
let pageOverflow = ''

/**
 * Accessible dialog rendered in a portal (DESIGN.md §4.7). The header and footer stay put while the body scrolls;
 * on phones it fills the screen. `centered` is the small confirm / result box.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  tone = 'primary',
  centered,
  footer,
  children,
  size = 'md',
  dismissible = true,
}: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  // Keep the latest onClose without re-running the mount effect (which would steal focus)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  // Latest open, read from the Esc handler so it isn't stuck on the value from when the effect first ran
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  })

  // Stay mounted through the closing animation instead of vanishing the instant `open` flips false
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    if (open) {
      setClosing(false)
      setMounted(true)
      return
    }
    setClosing(true)
    const timer = setTimeout(() => setMounted(false), centered ? 660 : 620)
    return () => clearTimeout(timer)
  }, [open, centered])

  // Esc to close, lock page scroll, move focus in and restore it on close — held for the whole mounted lifetime
  // (including the closing animation), not just while `open` is true.
  useEffect(() => {
    if (!mounted) return
    const previous = document.activeElement as HTMLElement | null
    const entry = { open: () => openRef.current }
    if (stack.length === 0) {
      pageOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    stack.push(entry)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !dismissible || !openRef.current) return
      // A confirm box above this dialog takes the key
      if (stack.filter((d) => d.open()).at(-1) === entry) onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    const focusTarget =
      panelRef.current?.querySelector<HTMLElement>('input, select, textarea, [data-autofocus]') ??
      panelRef.current?.querySelector<HTMLElement>('[data-modal-footer] button:last-child')
    focusTarget?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(entry), 1)
      if (stack.length === 0) document.body.style.overflow = pageOverflow
      previous?.focus()
    }
  }, [mounted, dismissible])

  if (!mounted) return null

  const closeButton = dismissible && (
    <button
      type="button"
      aria-label="ปิด"
      onClick={onClose}
      className={cn(
        'group grid size-10 shrink-0 place-items-center rounded-full bg-fill text-ink-2 transition-colors duration-200 ease-smooth hover:bg-fill-strong max-sm:size-11',
        centered && 'absolute top-5 right-5',
      )}
    >
      <IconClose className="size-5 transition-transform duration-200 ease-smooth group-hover:rotate-90" />
    </button>
  )
  const heading = (
    <h3 id={titleId} className={cn('font-semibold tracking-tight', centered ? 'pr-10 text-display' : 'text-title')}>
      {title}
    </h3>
  )

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-100 flex items-center justify-center bg-black/20 p-6 backdrop-blur-md',
        !centered && 'max-sm:items-stretch max-sm:p-0 max-sm:pt-14',
        closing ? 'animate-fade-out' : 'animate-fade-in',
      )}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && dismissible) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative max-h-full w-full rounded-card border border-line bg-surface shadow-modal',
          sizes[size],
          centered
            ? cn('overflow-y-auto p-8 text-center', closing ? 'animate-confirm-out' : 'animate-confirm-in')
            : cn('flex flex-col overflow-hidden max-sm:max-w-none max-sm:rounded-b-none', closing ? 'animate-modal-out' : 'animate-modal-in'),
        )}
      >
        {centered ? (
          <>
            {closeButton}
            {icon && <div className={cn('mx-auto mb-5 grid size-16 place-items-center rounded-[1.25rem] [&>svg]:size-8', toneClass[tone])}>{icon}</div>}
            {heading}
            {description && <p className="mt-2.5 text-base leading-relaxed text-muted">{description}</p>}
            {children && <div className="mt-6">{children}</div>}
            {footer && (
              <div data-modal-footer className="mt-8 flex justify-center gap-3">
                {footer}
              </div>
            )}
          </>
        ) : (
          <>
            <header className="flex items-start gap-3.5 border-b border-line px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4">
              {icon && (
                <div
                  className={cn(
                    'grid size-12 shrink-0 place-items-center rounded-2xl max-sm:hidden [&>svg]:size-6',
                    tone === 'primary' ? 'bg-primary text-on-primary' : toneClass[tone],
                  )}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                {heading}
                {description && <p className="text-control text-muted">{description}</p>}
              </div>
              {closeButton}
            </header>
            {/* Always present so the footer sits at the bottom of the full-screen phone sheet */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">{children}</div>
            {footer && (
              <div
                data-modal-footer
                className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line bg-fill px-4 py-3 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-3.5 max-sm:[&>button]:h-12 max-sm:[&>button]:flex-1"
              >
                {footer}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
