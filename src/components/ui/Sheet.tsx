import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from '@/components/icons'
import { cn } from '@/lib/cn'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  side?: 'right' | 'left' | 'bottom'
  /** `nav`: the dark navigation surface, for menus opened from the bottom bar */
  tone?: 'default' | 'nav'
  footer?: ReactNode
  children?: ReactNode
  className?: string
}

/** Side (or bottom) panel that slides over the page; closes on backdrop click / Esc (shadcn Sheet). */
export function Sheet({ open, onClose, title, description, side = 'right', tone = 'default', footer, children, className }: SheetProps) {
  const dark = tone === 'nav'
  const titleId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 animate-fade-in bg-black/30" onClick={onClose} />
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'absolute flex w-full flex-col border-line bg-surface shadow-modal outline-none',
          side === 'right' && 'inset-y-0 right-0 max-w-md animate-sheet-in-right border-l',
          side === 'left' && 'inset-y-0 left-0 max-w-md animate-sheet-in-left border-r',
          side === 'bottom' && 'inset-x-0 bottom-0 max-h-[85dvh] animate-sheet-in-bottom rounded-t-[28px] border-t',
          dark && 'border-white/18 bg-nav bg-[image:var(--nav-bg-bar)] pb-[env(safe-area-inset-bottom,0px)] text-nav-ink',
          className,
        )}
      >
        <header className={cn('flex justify-between gap-4 border-b', dark ? 'border-nav-line' : 'border-line', side === 'bottom' ? 'items-center px-5 py-3' : 'items-start p-6')}>
          <div className="min-w-0">
            <h2 id={titleId} className="text-title font-semibold tracking-tight">
              {title}
            </h2>
            {description && <p className="mt-1 text-control text-muted">{description}</p>}
          </div>
          <button
            type="button"
            aria-label="ปิด"
            onClick={onClose}
            className={cn(
              'grid size-11 shrink-0 place-items-center rounded-full transition-colors [&>svg]:size-4',
              dark ? 'bg-white/8 text-nav-ink hover:bg-white/16 focus-visible:outline-theme' : 'bg-fill text-ink-2 hover:bg-fill-strong',
            )}
          >
            <IconClose />
          </button>
        </header>
        <div className={cn('flex-1 overflow-y-auto', side === 'bottom' ? 'p-3' : 'p-6')}>{children}</div>
        {footer && <footer className="flex justify-end gap-3 border-t border-line p-6">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  )
}
