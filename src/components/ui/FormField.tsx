import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface FormFieldProps {
  label?: ReactNode
  htmlFor?: string
  required?: boolean
  error?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}

/** Label + control + error/hint. Used by every form control (DESIGN.md §6.8). */
export function FormField({ label, htmlFor, required, error, hint, className, children }: FormFieldProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-control font-medium text-ink-2">
          {label}
          {required && <span className="ml-0.5 text-danger-fg">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="text-sm text-danger-fg">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-muted">{hint}</p>
      )}
    </div>
  )
}

/** Shared input look: 48px tall, 14px radius; tint, focus ring and states come from `.control` (index.css). */
export const controlClass = (invalid?: boolean) =>
  cn(
    'control h-12 w-full rounded-control border px-4 text-base text-ink outline-none',
    'placeholder:text-placeholder disabled:cursor-not-allowed disabled:text-muted',
    invalid && 'control-invalid',
  )
