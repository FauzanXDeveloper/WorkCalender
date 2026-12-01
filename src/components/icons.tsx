import type { ReactNode } from 'react'
import { cx } from '../lib/styles'

type Props = { className?: string }

const base = 'h-4 w-4'

function svg(children: ReactNode, className?: string) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx(base, className)}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function IconPlus({ className }: Props) {
  return svg(<path d="M12 5v14M5 12h14" />, className)
}

export function IconChevronLeft({ className }: Props) {
  return svg(<path d="M15 18l-6-6 6-6" />, className)
}

export function IconChevronRight({ className }: Props) {
  return svg(<path d="M9 18l6-6-6-6" />, className)
}

export function IconLock({ className }: Props) {
  return svg(
    <>
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 118 0v3" />
    </>,
    className,
  )
}

export function IconSettings({ className }: Props) {
  return svg(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </>,
    className,
  )
}

export function IconMoon({ className }: Props) {
  return svg(<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />, className)
}

export function IconSun({ className }: Props) {
  return svg(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>,
    className,
  )
}

export function IconRefresh({ className }: Props) {
  return svg(
    <>
      <path d="M21 12a9 9 0 11-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </>,
    className,
  )
}

export function IconMail({ className }: Props) {
  return svg(
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M3 6l9 7 9-7" />
    </>,
    className,
  )
}

export function IconTrash({ className }: Props) {
  return svg(
    <>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
    </>,
    className,
  )
}

export function IconX({ className }: Props) {
  return svg(<path d="M18 6L6 18M6 6l12 12" />, className)
}

export function IconAlert({ className }: Props) {
  return svg(
    <>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
    </>,
    className,
  )
}

export function IconCheck({ className }: Props) {
  return svg(<path d="M20 6L9 17l-5-5" />, className)
}

export function IconClock({ className }: Props) {
  return svg(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>,
    className,
  )
}

export function IconKey({ className }: Props) {
  return svg(
    <>
      <circle cx="7.5" cy="15.5" r="3.5" />
      <path d="M10 13l8-8M15 5l3 3M17 7l2-2" />
    </>,
    className,
  )
}
