import type { Priority } from './types'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export const priorityChip: Record<Priority, string> = {
  high: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25',
  medium:
    'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  low: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/25',
}

export const priorityDot: Record<Priority, string> = {
  high: 'bg-rose-500',
  medium: 'bg-amber-500',
  low: 'bg-sky-500',
}

export const priorityBar: Record<Priority, string> = {
  high: 'bg-rose-400 dark:bg-rose-500',
  medium: 'bg-amber-400 dark:bg-amber-500',
  low: 'bg-sky-400 dark:bg-sky-500',
}
