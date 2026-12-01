import type { ReactNode } from 'react'
import { IconAlert, IconCheck, IconX } from './icons'

interface Props {
  kind?: 'error' | 'success'
  children: ReactNode
  onClose?: () => void
}

export function Alert({ kind = 'error', children, onClose }: Props) {
  const tone =
    kind === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${tone}`}
    >
      <span className="mt-0.5 shrink-0">
        {kind === 'error' ? (
          <IconAlert className="h-4 w-4" />
        ) : (
          <IconCheck className="h-4 w-4" />
        )}
      </span>
      <span className="flex-1 leading-relaxed">{children}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
          aria-label="Dismiss"
        >
          <IconX className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
