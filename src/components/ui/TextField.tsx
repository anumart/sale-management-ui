import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { controlClass, FormField } from './FormField'

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'prefix'> {
  label?: ReactNode
  error?: string
  hint?: ReactNode
  /** Adornment inside the input on the left, e.g. "$" or an icon */
  prefix?: ReactNode
  /** Control inside the input on the right, e.g. a show-password button */
  suffix?: ReactNode
  containerClassName?: string
}

/** Textbox with label, prefix, validation message (DESIGN.md §6.8). */
export function TextField({
  label,
  error,
  hint,
  prefix,
  suffix,
  required,
  id,
  className,
  containerClassName,
  ...props
}: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <FormField label={label} htmlFor={inputId} required={required} error={error} hint={hint} className={containerClassName}>
      <div className="control-wrap relative">
        {prefix && (
          <span className="control-icon pointer-events-none absolute top-1/2 left-4 z-10 -translate-y-1/2 [&>svg]:size-5">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          required={required}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(controlClass(!!error), prefix && 'pl-10', suffix && 'pr-14', className)}
          {...props}
        />
        {suffix && <span className="absolute top-1/2 right-1.5 -translate-y-1/2">{suffix}</span>}
      </div>
    </FormField>
  )
}
