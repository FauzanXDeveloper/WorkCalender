import { addDays, endOfDay, isToday, parseISO } from 'date-fns'
import { relativeTo } from '../../shared/reminder-core.mjs'
import { formatTime } from '../lib/dates'
import { cx, priorityBar } from '../lib/styles'
import type { Task } from '../lib/types'
import { IconCheck, IconClock, IconMail } from './icons'

interface Props {
  tasks: Task[]
  onOpen: (task: Task) => void
  onCreate: () => void
}

export function UpcomingPanel({ tasks, onOpen, onCreate }: Props) {
  const now = new Date()
  const nowMs = now.getTime()
  const todayEnd = endOfDay(now).getTime()
  const weekEnd = addDays(now, 7).getTime()

  const open = tasks.filter((task) => task.status !== 'done')

  const overdue = open
    .filter((task) => Date.parse(task.dueAt) < nowMs)
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))

  const today = open
    .filter((task) => Date.parse(task.dueAt) >= nowMs && isToday(parseISO(task.dueAt)))
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))

  const soon = open
    .filter((task) => {
      const due = Date.parse(task.dueAt)
      return due > todayEnd && due <= weekEnd
    })
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))

  const doneThisWeek = tasks.filter(
    (task) =>
      task.status === 'done' &&
      task.completedAt !== null &&
      Date.parse(task.completedAt) > addDays(now, -7).getTime(),
  ).length

  const remindersOn = open.filter((task) => task.emailReminders && task.remindMinutes.length > 0).length

  return (
    <aside className="flex flex-col gap-4">
      <div className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">Focus</h2>
          <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {open.length} open
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {overdue.length > 0
            ? `${overdue.length} item${overdue.length === 1 ? '' : 's'} past due`
            : 'Everything is on track.'}
        </p>
      </div>

      <Section
        title="Overdue"
        tone="text-rose-600 dark:text-rose-400"
        tasks={overdue}
        onOpen={onOpen}
        empty="Nothing overdue."
      />

      <Section
        title="Due today"
        tasks={today}
        onOpen={onOpen}
        empty="Nothing left for today."
      />

      <Section
        title="Next 7 days"
        tasks={soon}
        onOpen={onOpen}
        empty="The week ahead is clear."
        showDate
      />

      <div className="card p-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <IconMail className="h-4 w-4" />
          <span>
            <strong className="font-semibold text-slate-700 dark:text-slate-200">
              {remindersOn}
            </strong>{' '}
            task{remindersOn === 1 ? '' : 's'} set to email you
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <IconCheck className="h-4 w-4 text-emerald-500" />
          <span>{doneThisWeek} completed this week</span>
        </div>
        <button type="button" onClick={onCreate} className="btn-outline mt-3 w-full">
          Add a task
        </button>
      </div>
    </aside>
  )
}

function Section({
  title,
  tasks,
  onOpen,
  empty,
  tone,
  showDate,
}: {
  title: string
  tasks: Task[]
  onOpen: (task: Task) => void
  empty: string
  tone?: string
  showDate?: boolean
}) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <h3 className={cx('text-xs font-semibold tracking-[0.06em] uppercase', tone ?? 'text-slate-500 dark:text-slate-400')}>
          {title}
        </h3>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          {tasks.length}
        </span>
      </div>
      {tasks.length === 0 ? (
        <p className="px-4 py-3 text-xs text-slate-400 dark:text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => (
            <li key={task.id}>
              <button
                type="button"
                onClick={() => onOpen(task)}
                className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <span className={cx('mt-1 h-8 w-1 shrink-0 rounded-full', priorityBar[task.priority])} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{task.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <IconClock className="h-3 w-3" />
                    <span>
                      {showDate
                        ? new Intl.DateTimeFormat(undefined, {
                            weekday: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          }).format(parseISO(task.dueAt))
                        : formatTime(task.dueAt)}
                    </span>
                    {task.status === 'in_progress' && (
                      <span className="chip bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
                        doing
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 pt-1 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                  {relativeTo(task.dueAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
