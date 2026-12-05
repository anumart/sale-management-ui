import type { ReactNode } from 'react'

/** A titled group of fields inside a form: two columns from tablet width up (full-width fields use `sm:col-span-2`). */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="not-first:mt-6">
      <h4 className="mb-3 flex items-center gap-2.5 text-lg font-semibold">
        <span aria-hidden="true" className="h-4.5 w-1 shrink-0 rounded-full bg-theme" />
        {title}
      </h4>
      <div className="grid gap-3.5 sm:grid-cols-2">{children}</div>
    </section>
  )
}

/**
 * Lines above the buttons in a form's modal footer: what the asterisk means, and how many fields still need fixing.
 * `showRequiredNote={false}` drops the asterisk line and keeps only the error count.
 */
export function FormStatus({ errorCount, showRequiredNote = true }: { errorCount: number; showRequiredNote?: boolean }) {
  return (
    <>
      {showRequiredNote && (
        <p className="basis-full text-center text-sm text-muted max-sm:hidden">
          <span className="text-danger-fg">*</span> จำเป็นต้องกรอก
        </p>
      )}
      {errorCount > 0 && (
        <p role="status" className="basis-full text-center text-control font-semibold text-danger-fg">
          ต้องแก้ {errorCount} ช่อง
        </p>
      )}
    </>
  )
}
