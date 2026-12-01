import { useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { dayKey, formatTime, groupByDay, isToday, WEEK_STARTS_ON } from '../lib/dates'
import { cx, priorityChip, priorityDot } from '../lib/styles'
import type { Task } from '../lib/types'
import { IconChevronLeft, IconChevronRight } from './icons'

interface Props {
  tasks: Task[]
  onCreate: (day: Date) => void
  onOpen: (task: Task) => void
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const VISIBLE_PER_DAY = 3

export function Calendar({ tasks, onCreate, onOpen }: Props) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const grouped = useMemo(() => groupByDay(tasks), [tasks])

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: WEEK_STARTS_ON })
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: WEEK_STARTS_ON })
    return eachDayOfInterval({ start, end })
  }, [month])

  return (
    <section className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn-ghost px-2 py-1.5"
            onClick={() => setMonth((value) => subMonths(value, 1))}
            aria-label="Previous month"
          >
            <IconChevronLeft />
          </button>
          <button
            type="button"
            className="btn-ghost px-2 py-1.5"
            onClick={() => setMonth((value) => addMonths(value, 1))}
            aria-label="Next month"
          >
            <IconChevronRight />
          </button>
          <h2 className="ml-1.5 text-base font-semibold tracking-tight">
            {format(month, 'MMMM yyyy')}
          </h2>
        </div>
        <button
          type="button"
          className="btn-outline px-2.5 py-1 text-xs"
          onClick={() => setMonth(startOfMonth(new Date()))}
        >
          Today
        </button>
      </header>

      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40">
        {WEEKDAYS.map((label) => (
          <div
            key={label}
            className="px-2 py-1.5 text-center text-[10px] font-semibold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = dayKey(day)
          const dayTasks = grouped.get(key) ?? []
          const outside = !isSameMonth(day, month)
          const current = isToday(day)
          const extra = dayTasks.length - VISIBLE_PER_DAY

          return (
            <div
              key={key}
              role="button"
              tabIndex={0}
              onClick={() => onCreate(day)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onCreate(day)
                }
              }}
              className={cx(
                'group min-h-[92px] cursor-pointer border-r border-b border-slate-200 p-1.5 transition-colors last:border-r-0 sm:min-h-[112px] sm:p-2 dark:border-slate-800',
                outside
                  ? 'bg-slate-50/50 dark:bg-slate-950/40'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40',
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cx(
                    'grid h-6 w-6 place-items-center rounded-full text-xs font-semibold',
                    current
                      ? 'bg-indigo-600 text-white'
                      : outside
                        ? 'text-slate-400 dark:text-slate-600'
                        : 'text-slate-700 dark:text-slate-300',
                  )}
                >
                  {format(day, 'd')}
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onCreate(day)
                  }}
                  className="hidden h-5 w-5 items-center justify-center rounded text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-700 sm:flex dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  aria-label={`Add task on ${format(day, 'd MMMM')}`}
                >
                  +
                </button>
              </div>

              <div className="mt-1 space-y-1">
                {dayTasks.slice(0, VISIBLE_PER_DAY).map((task) => {
                  const done = task.status === 'done'
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onOpen(task)
                      }}
                      className={cx(
                        'flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-[11px] font-medium',
                        priorityChip[task.priority],
                        done && 'opacity-50 line-through',
                      )}
                      title={`${formatTime(task.dueAt)} · ${task.title}`}
                    >
                      <span
                        className={cx('h-1.5 w-1.5 shrink-0 rounded-full', priorityDot[task.priority])}
                      />
                      <span className="truncate">{task.title}</span>
                    </button>
                  )
                })}
                {extra > 0 && (
                  <p className="px-1.5 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    +{extra} more
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <footer className="flex items-center justify-between gap-3 px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Click a day to add a task</span>
        <div className="flex items-center gap-3">
          <Legend dot="bg-rose-500" label="High" />
          <Legend dot="bg-amber-500" label="Medium" />
          <Legend dot="bg-sky-500" label="Low" />
        </div>
      </footer>
    </section>
  )
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cx('h-1.5 w-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}
