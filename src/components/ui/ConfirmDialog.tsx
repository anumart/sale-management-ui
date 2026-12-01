import type { ReactNode } from 'react'
import { IconCheck, IconInfo, IconTrash, IconWarning } from '@/components/icons'
import { useConfirmStore } from '@/stores/confirmStore'
import { Button } from './Button'
import { Modal } from './Modal'

export interface ConfirmDialogProps {
  open: boolean
  title: ReactNode
  message?: ReactNode
  /** Summary strip under the message (record number, amount…) */
  detail?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary' | 'warning' | 'info'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

const icons = { danger: <IconTrash />, primary: <IconCheck />, warning: <IconWarning />, info: <IconInfo /> }

/** Centered confirm box (DESIGN.md §4.7). Destructive actions must go through this. */
export function ConfirmDialog({
  open,
  title,
  message,
  detail,
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  tone = 'danger',
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      centered
      size="sm"
      tone={tone}
      icon={icons[tone]}
      title={title}
      description={message}
      detail={detail}
      dismissible={!loading}
      footer={
        <>
          <Button variant="soft" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}

/** Renders the imperative `confirm()` requests. Mount once in the app layout. */
export function ConfirmHost() {
  const request = useConfirmStore((s) => s.request)
  const settle = useConfirmStore((s) => s.settle)
  return (
    <ConfirmDialog
      open={!!request}
      title={request?.title}
      message={request?.message}
      detail={request?.detail}
      confirmLabel={request?.confirmLabel}
      cancelLabel={request?.cancelLabel}
      tone={request?.tone}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  )
}
