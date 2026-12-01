/**
 * Reminder rules shared by the UI and the GitHub Actions cron job.
 *
 * Kept dependency free (no date-fns) so it can be imported by plain Node.
 */

export function reminderKey(taskId, offsetMinutes) {
  return `${taskId}:${offsetMinutes}`
}

/**
 * Which reminders must be delivered right now.
 *
 * The comparison is `now >= remindAt` rather than "equal", so a cron run that
 * GitHub delays by 20 minutes still delivers the reminder instead of skipping
 * it. Anything more than `maxOverdueHours` past its deadline is dropped so a
 * broken schedule cannot flood the inbox weeks later.
 */
export function dueReminders(tasks, sent = {}, now = new Date(), options = {}) {
  const maxOverdueHours = options.maxOverdueHours ?? 48
  const nowMs = now.getTime()
  const due = []

  for (const task of tasks ?? []) {
    if (!task || task.emailReminders === false) continue
    if (task.status === 'done' || task.completedAt) continue

    const dueMs = Date.parse(task.dueAt)
    if (!Number.isFinite(dueMs)) continue
    if (nowMs > dueMs + maxOverdueHours * 3600_000) continue

    const offsets = Array.isArray(task.remindMinutes) ? task.remindMinutes : []
    for (const offset of offsets) {
      if (!Number.isFinite(offset)) continue
      const key = reminderKey(task.id, offset)
      if (sent[key]) continue

      const remindAt = dueMs - offset * 60_000
      if (nowMs < remindAt) continue

      due.push({
        task,
        offset,
        key,
        remindAt: new Date(remindAt).toISOString(),
        state:
          nowMs >= dueMs
            ? 'overdue'
            : offset === 0
              ? 'due-now'
              : 'due-soon',
      })
    }
  }

  return due.sort(
    (a, b) =>
      Date.parse(a.task.dueAt) - Date.parse(b.task.dueAt) || a.offset - b.offset,
  )
}

/** Drop ledger entries for deleted or completed tasks so the file stays small. */
export function pruneLedger(sent, tasks) {
  const alive = new Map((tasks ?? []).map((task) => [task.id, task]))
  const next = {}
  for (const [key, value] of Object.entries(sent ?? {})) {
    const id = key.slice(0, key.lastIndexOf(':'))
    const task = alive.get(id)
    if (!task) continue
    if (task.status === 'done' || task.completedAt) continue
    next[key] = value
  }
  return next
}

export function formatDue(iso, timeZone = 'Asia/Kuala_Lumpur') {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

export function relativeTo(iso, now = new Date()) {
  const diff = Date.parse(iso) - now.getTime()
  if (!Number.isFinite(diff)) return ''
  const minutes = Math.round(Math.abs(diff) / 60_000)
  if (minutes < 1) return 'now'

  let label
  if (minutes < 60) {
    label = `${minutes}m`
  } else if (minutes < 1440) {
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    label = rest ? `${hours}h ${rest}m` : `${hours}h`
  } else {
    const days = Math.floor(minutes / 1440)
    const hours = Math.floor((minutes % 1440) / 60)
    label = hours ? `${days}d ${hours}h` : `${days}d`
  }
  return diff >= 0 ? `in ${label}` : `${label} overdue`
}

export const REMINDER_PRESETS = [
  { minutes: 10080, label: '1 week before' },
  { minutes: 1440, label: '1 day before' },
  { minutes: 180, label: '3 hours before' },
  { minutes: 30, label: '30 min before' },
  { minutes: 0, label: 'At due time' },
]

export const DEFAULT_REMINDERS = [1440, 180, 30]
