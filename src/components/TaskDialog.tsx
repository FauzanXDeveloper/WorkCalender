import { useState } from 'react'
import { DEFAULT_REMINDERS, REMINDER_PRESETS } from '../../shared/reminder-core.mjs'
import { fromLocalInput, toLocalInput } from '../lib/dates'
import { cx } from '../lib/styles'
import type { Priority, Status, Task } from '../lib/types'
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, STATUSES } from '../lib/types'
import { Alert } from './Alert'
import { Modal } from './Modal'
import { IconTrash } from './icons'

interface Props {
  task: Task | null
  defaultDue: string
  onClose: () => void
  onSave: (task: Task) => void
  onDelete: (id: string) => void
}

function humanizeMinutes(minutes: number): string {
  const preset = REMINDER_PRESETS.find((item: { minutes: number }) => item.minutes === minutes)
  if (preset) return preset.label
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'} before`
  if (minutes % 60 === 0) return `${minutes / 60} hour${minutes === 60 ? '' : 's'} before`
  return `${minutes} min before`
}

export function TaskDialog({ task, defaultDue, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [due, setDue] = useState(toLocalInput(task?.dueAt ?? defaultDue))
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium')
  const [status, setStatus] = useState<Status>(task?.status ?? 'todo')
  const [remindMinutes, setRemindMinutes] = useState<number[]>(
    task?.remindMinutes ?? DEFAULT_REMINDERS,
  )
  const [emailReminders, setEmailReminders] = useState(task?.emailReminders ?? true)
  const [custom, setCustom] = useState('')
  const [error, setError] = useState<string | null>(null)

  const toggleReminder = (minutes: number) => {
    setRemindMinutes((current) =>
      current.includes(minutes)
        ? current.filter((value) => value !== minutes)
        : [...current, minutes],
    )
  }

  const addCustom = () => {
    const value = Number(custom)
    if (!Number.isFinite(value) || value < 0 || value > 525_600) {
      setError('Enter a number of minutes between 0 and 525600 (one year).')
      return
    }
    setRemindMinutes((current) => [...new Set([...current, Math.round(value)])])
    setCustom('')
    setError(null)
  }

  const submit = () => {
    if (!title.trim()) {
      setError('Give the task a title.')
      return
    }
    if (!due) {
      setError('Pick a due date and time.')
      return
    }
    const nowIso = new Date().toISOString()
    const id =
      task?.id ??
      (typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

    onSave({
      id,
      title: title.trim(),
      notes: notes.trim(),
      dueAt: fromLocalInput(due),
      priority,
      status,
      remindMinutes: [...new Set(remindMinutes)].sort((a, b) => b - a),
      emailReminders,
      createdAt: task?.createdAt ?? nowIso,
      updatedAt: nowIso,
      completedAt:
        status === 'done' ? (task?.completedAt ?? nowIso) : null,
    })
  }

  const extraReminders = remindMinutes.filter(
    (minutes) => !REMINDER_PRESETS.some((preset: { minutes: number }) => preset.minutes === minutes),
  )

  return (
    <Modal
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      subtitle="Deadlines are stored in UTC and shown in your local time."
      footer={
        <>
          {task ? (
            <button
              type="button"
              className="btn-ghost text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              onClick={() => {
                if (window.confirm(`Delete "${task.title}"?`)) onDelete(task.id)
              }}
            >
              <IconTrash />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={submit}>
              {task ? 'Save changes' : 'Add task'}
            </button>
          </div>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="field-label" htmlFor="task-title">
            Title
          </label>
          <input
            id="task-title"
            className="field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Submit Q4 report"
            autoFocus
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="task-due">
              Due
            </label>
            <input
              id="task-due"
              type="datetime-local"
              className="field"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="task-status">
              Status
            </label>
            <select
              id="task-status"
              className="field"
              value={status}
              onChange={(event) => setStatus(event.target.value as Status)}
            >
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {STATUS_LABEL[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="field-label">Priority</span>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((value) => {
              const active = priority === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPriority(value)}
                  className={cx(
                    'rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-300'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  {PRIORITY_LABEL[value]}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="task-notes">
            Notes
          </label>
          <textarea
            id="task-notes"
            className="field min-h-20 resize-y"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Anything worth remembering…"
          />
        </div>

        <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Email reminders</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sent by a GitHub Action every 15 minutes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={emailReminders}
              onClick={() => setEmailReminders((value) => !value)}
              className={cx(
                'relative h-6 w-11 shrink-0 rounded-full transition',
                emailReminders ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700',
              )}
            >
              <span
                className={cx(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
                  emailReminders ? 'left-5.5' : 'left-0.5',
                )}
              />
            </button>
          </div>

          <div className={cx('mt-3 flex flex-wrap gap-1.5', !emailReminders && 'pointer-events-none opacity-40')}>
            {REMINDER_PRESETS.map((preset: { minutes: number; label: string }) => {
              const active = remindMinutes.includes(preset.minutes)
              return (
                <button
                  key={preset.minutes}
                  type="button"
                  onClick={() => toggleReminder(preset.minutes)}
                  className={cx(
                    'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-300'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  {active && '✓ '}
                  {preset.label}
                </button>
              )
            })}
            {extraReminders.map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => toggleReminder(minutes)}
                className="rounded-full border border-indigo-500 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/10 dark:text-indigo-300"
              >
                ✓ {humanizeMinutes(minutes)}
              </button>
            ))}
          </div>

          <div className={cx('mt-2.5 flex items-center gap-2', !emailReminders && 'pointer-events-none opacity-40')}>
            <input
              type="number"
              min={0}
              className="field h-8 w-28 py-1 text-xs"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              placeholder="Minutes"
            />
            <button type="button" className="btn-outline h-8 px-2.5 py-1 text-xs" onClick={addCustom}>
              Add custom
            </button>
          </div>

          <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            {remindMinutes.length === 0
              ? 'No reminders selected — no email will be sent.'
              : `Reminder set: ${[...remindMinutes]
                  .sort((a, b) => b - a)
                  .map(humanizeMinutes)
                  .join(' · ')}`}
          </p>
        </div>

        {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
      </div>
    </Modal>
  )
}
