export type Priority = 'low' | 'medium' | 'high'
export type Status = 'todo' | 'in_progress' | 'done'

export interface Task {
  id: string
  title: string
  notes: string
  /** ISO 8601 UTC timestamp. Rendered in the browser's local timezone. */
  dueAt: string
  priority: Priority
  status: Status
  /** Minutes before the deadline at which an email is sent, e.g. [1440, 30]. */
  remindMinutes: number[]
  emailReminders: boolean
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

export interface TaskDoc {
  version: number
  tasks: Task[]
}

export interface Settings {
  owner: string
  repo: string
  branch: string
  pat: string
}

export interface Envelope {
  v: number
  alg: string
  kdf: { name: string; hash: string; iterations: number; salt: string }
  iv: string
  ciphertext: string
}

export const PRIORITIES: Priority[] = ['high', 'medium', 'low']
export const STATUSES: Status[] = ['todo', 'in_progress', 'done']

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}
