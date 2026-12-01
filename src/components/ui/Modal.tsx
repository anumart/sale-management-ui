import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from '@/components/icons'
import { cn } from '@/lib/cn'

export type ModalTone = 'primary' | 'danger' | 'success' | 'warning' | 'info' | 'accent'

/** Icon circle per tone; the halo and ripple rings take the tone's color. */
const toneClass: Record<ModalTone, string> = {
  primary: 'bg-primary text-on-primary',
  danger: 'bg-danger-bg text-danger-fg',
  success: 'bg-success text-on-success',
  warning: 'bg-warning-bg text-warning-fg',
  info: 'bg-info-bg text-info-fg',
  accent: 'bg-accent-soft text-accent-dark',
}

/** How long the dialog stays mounted for its closing animation (`--animate-confirm-out`). */
const CLOSE_MS = 680

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  /** Icon in a ringed circle above the title */
  icon?: ReactNode
  tone?: ModalTone
  /** The small box with equal-width buttons — use for confirmations and results */
  centered?: boolean
  /** `centered` only: one summary strip under the text (record number, amount, file…) */
  detail?: ReactNode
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

function HaloIcon({ tone, className, children }: { tone: ModalTone; className: string; children: ReactNode }) {
  return (
    <div className={cn('halo mx-auto', className)} style={{ '--halo': `var(--color-${tone})` } as CSSProperties}>
      <span aria-hidden className="halo-ripple" />
      <span aria-hidden className="halo-ripple" />
      <span aria-hidden className="halo-ripple" />
      <div className={cn('halo-core', toneClass[tone])}>{children}</div>
    </div>
  )
}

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
  detail,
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
    const timer = setTimeout(() => setMounted(false), CLOSE_MS)
    return () => clearTimeout(timer)
  }, [open])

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
      className="group absolute top-4.5 right-4.5 grid size-10 place-items-center rounded-full bg-fill text-ink-2 transition-colors duration-200 ease-smooth hover:bg-fill-strong max-sm:top-3 max-sm:right-3 max-sm:size-11"
    >
      <IconClose className="size-5 transition-transform duration-200 ease-smooth group-hover:rotate-90" />
    </button>
  )
  const heading = (
    // Side padding keeps a long title clear of the close button
    <h3 id={titleId} className="px-9 text-display font-semibold tracking-tight">
      {title}
    </h3>
  )

  return createPortal(
    <div className={cn('fixed inset-0 z-100 flex items-center justify-center p-6', !centered && 'max-sm:items-stretch max-sm:p-0 max-sm:pt-14')}>
      {/* A sibling of the panel, so its fade doesn't fade the panel with it */}
      <div
        className={cn(
          'absolute inset-0 bg-black/20 backdrop-blur-md motion-reduce:[animation-duration:1ms]',
          closing ? 'animate-backdrop-out' : 'animate-backdrop-in',
        )}
        onMouseDown={() => {
          if (dismissible) onClose()
        }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative max-h-full w-full rounded-card border border-line bg-surface shadow-modal motion-reduce:[animation-duration:1ms]',
          sizes[size],
          closing ? 'animate-confirm-out' : 'animate-confirm-in',
          centered ? 'overflow-y-auto p-8 text-center' : 'flex flex-col overflow-hidden max-sm:max-w-none max-sm:rounded-b-none',
        )}
      >
        {centered ? (
          <>
            {closeButton}
            {icon && (
              <HaloIcon tone={tone} className="mt-3 mb-7 size-18 [&_svg]:size-8">
                {icon}
              </HaloIcon>
            )}
            {heading}
            {description && <p className="mt-2 text-base leading-relaxed text-muted">{description}</p>}
            {detail && (
              <div
                className={cn(
                  'mt-4 flex flex-wrap items-center justify-between gap-x-3 rounded-control px-4 py-3 text-control',
                  tone === 'warning' ? 'justify-center bg-warning-bg font-semibold text-warning-fg' : 'bg-fill',
                )}
              >
                {detail}
              </div>
            )}
            {children && <div className="mt-6">{children}</div>}
            {footer && (
              <div data-modal-footer className="mt-6 flex gap-3 [&>*]:flex-1 max-sm:[&>*]:px-3">
                {footer}
              </div>
            )}
          </>
        ) : (
          <>
            <header className="border-b border-line px-4 py-4 text-center sm:px-8 sm:pt-8 sm:pb-5">
              {closeButton}
              {icon && (
                // Left out on phones and short screens, where the form needs the height
                <HaloIcon tone={tone} className="halo-sm mt-2 mb-6 size-15 max-sm:hidden [@media(max-height:44rem)]:hidden [&_svg]:size-7">
                  {icon}
                </HaloIcon>
              )}
              {heading}
              {description && <p className="mt-1 text-control text-muted">{description}</p>}
            </header>
            {/* Always present so the footer sits at the bottom of the full-screen phone sheet */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-8 sm:py-5">{children}</div>
            {footer && (
              <div
                data-modal-footer
                className="flex flex-wrap items-center justify-center gap-3 border-t border-line px-4 py-3 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:py-5 sm:[&>button]:min-w-45 max-sm:[&>button]:flex-1"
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
