import { Alert } from './Alert'
import { Button } from './Button'

export interface QueryErrorStateProps {
  /** Thai message to show — pass `toApiError(query.error).message` (R12, R13). */
  message: string
  onRetry: () => void
  /** Disables the button while the retry is in flight. */
  retrying?: boolean
  className?: string
}

/** Error state of a failed query with a retry button (R10) — the shared "error" of loading / empty / error. */
export function QueryErrorState({ message, onRetry, retrying, className }: QueryErrorStateProps) {
  return (
    <Alert
      tone="danger"
      title={message}
      className={className}
      action={
        <Button size="sm" variant="soft" onClick={onRetry} loading={retrying}>
          ลองใหม่ (Retry)
        </Button>
      }
    />
  )
}
