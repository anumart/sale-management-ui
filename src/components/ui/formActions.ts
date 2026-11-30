import { confirm } from '@/stores/confirmStore'

/** Close handler for a form dialog: asks first when something typed would be lost. */
export function guardDiscard(dirty: boolean, close: () => void) {
  return async () => {
    if (dirty && !(await confirm({ title: 'ทิ้งข้อมูลที่กรอก?', message: 'ข้อมูลในฟอร์มนี้ยังไม่ได้บันทึก ถ้าปิดตอนนี้จะหายไป', confirmLabel: 'ทิ้งข้อมูล', cancelLabel: 'กรอกต่อ', tone: 'danger' }))) return
    close()
  }
}

/** After a failed submit: move to the first field marked invalid in the open dialog (waits for the errors to render). */
export function focusFirstInvalid() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus())
}
