import { format, isSameDay, parseISO } from 'date-fns'
import type { Task } from './types'

export const WEEK_STARTS_ON = 1 as const

export function dayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function taskDayKey(task: Task): string {
  return dayKey(parseISO(task.dueAt))
}

export function groupByDay(tasks: Task[]): Map<string, Task[]> {
  const map = new Map<string, Task[]>()
  for (const task of tasks) {
    const key = taskDayKey(task)
    const bucket = map.get(key)
    if (bucket) bucket.push(task)
    else map.set(key, [task])
  }
  for (const bucket of map.values()) {
    bucket.sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))
  }
  return map
}

export function isToday(date: Date): boolean {
  return isSameDay(date, new Date())
}

/** `datetime-local` input value in the viewer's local timezone. */
export function toLocalInput(iso: string): string {
  const date = parseISO(iso)
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

export function fromLocalInput(value: string): string {
  return new Date(value).toISOString()
}

export function defaultDueFor(day: Date): string {
  const date = new Date(day)
  date.setHours(17, 0, 0, 0)
  return date.toISOString()
}

export function formatTime(iso: string): string {
  return format(parseISO(iso), 'HH:mm')
}

export function formatLongDate(iso: string): string {
  return format(parseISO(iso), 'EEE d MMM yyyy, HH:mm')
}
