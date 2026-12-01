import { useState } from 'react'
import { format } from 'date-fns'
import type { Vault } from '../hooks/useVault'
import { defaultDueFor } from '../lib/dates'
import type { Task } from '../lib/types'
import { Alert } from './Alert'
import { Calendar } from './Calendar'
import { SettingsDialog } from './SettingsDialog'
import { TaskDialog } from './TaskDialog'
import { UpcomingPanel } from './UpcomingPanel'
import {
  IconLock,
  IconMoon,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconSun,
} from './icons'

interface Props {
  vault: Vault
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

export function Workspace({ vault, theme, onToggleTheme }: Props) {
  const [editing, setEditing] = useState<Task | null>(null)
  const [draftDue, setDraftDue] = useState<string | null>(null)
  const [showSettings, setShowSettings] = useState(false)

  const { tasks, settings } = vault

  const openNew = (day?: Date) => {
    setEditing(null)
    setDraftDue(defaultDueFor(day ?? new Date()))
  }

  const openTask = (task: Task) => {
    setEditing(task)
    setDraftDue(null)
  }

  const closeDialog = () => {
    setEditing(null)
    setDraftDue(null)
  }

  const saveTask = (task: Task) => {
    const exists = tasks.some((item) => item.id === task.id)
    const next = exists
      ? tasks.map((item) => (item.id === task.id ? task : item))
      : [...tasks, task]
    // Titles never appear in commit messages: the repo is public.
    vault.saveTasks(next, exists ? 'calendar: update task' : 'calendar: add task')
    closeDialog()
  }

  const deleteTask = (id: string) => {
    vault.saveTasks(
      tasks.filter((item) => item.id !== id),
      'calendar: delete task',
    )
    closeDialog()
  }

  const status = vault.saving
    ? 'Saving…'
    : vault.syncedAt
      ? `Synced ${format(vault.syncedAt, 'HH:mm')}`
      : 'Not synced'

  const toast = vault.error
    ? { kind: 'error' as const, text: vault.error, close: vault.clearError }
    : vault.notice
      ? { kind: 'success' as const, text: vault.notice, close: vault.clearNotice }
      : null

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-black text-white shadow-sm shadow-indigo-500/25">
              WC
            </div>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate text-sm font-bold tracking-tight">WorkCalender</h1>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {settings ? `${settings.owner}/${settings.repo}` : ''}
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <span
              className="mr-1 hidden items-center gap-1.5 text-[11px] font-medium text-slate-400 sm:flex dark:text-slate-500"
              title={vault.saving ? 'Writing to GitHub' : status}
            >
              <span
                className={
                  vault.saving
                    ? 'h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400'
                    : 'h-1.5 w-1.5 rounded-full bg-emerald-500'
                }
              />
              {status}
            </span>

            <button
              type="button"
              onClick={() => void vault.refresh()}
              className="btn-ghost px-2 py-1.5"
              title="Reload from GitHub"
              aria-label="Reload from GitHub"
            >
              <IconRefresh />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="btn-ghost px-2 py-1.5"
              title="Settings"
              aria-label="Settings"
            >
              <IconSettings />
            </button>
            <button
              type="button"
              onClick={vault.lock}
              className="btn-ghost px-2 py-1.5"
              title="Lock now"
              aria-label="Lock now"
            >
              <IconLock />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="btn-ghost px-2 py-1.5"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
            <button type="button" onClick={() => openNew()} className="btn-primary ml-1">
              <IconPlus />
              <span className="hidden sm:inline">New task</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-4 px-3 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1fr)_336px]">
        {tasks.length === 0 && (
          <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 lg:col-span-2">
            <div>
              <p className="text-sm font-semibold">Your calendar is empty</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any day to add a deadline, or press New task.
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={() => openNew()}>
              <IconPlus />
              Add your first task
            </button>
          </div>
        )}

        <Calendar tasks={tasks} onCreate={openNew} onOpen={openTask} />
        <UpcomingPanel tasks={tasks} onOpen={openTask} onCreate={() => openNew()} />
      </main>

      {(editing || draftDue) && (
        <TaskDialog
          key={editing?.id ?? draftDue ?? 'new'}
          task={editing}
          defaultDue={draftDue ?? defaultDueFor(new Date())}
          onClose={closeDialog}
          onSave={saveTask}
          onDelete={deleteTask}
        />
      )}

      {showSettings && settings && (
        <SettingsDialog
          settings={settings}
          error={vault.error}
          busy={vault.saving}
          onSave={(next) => {
            setShowSettings(false)
            void vault.connect(next)
          }}
          onChangePassphrase={vault.changePassphrase}
          onDisconnect={vault.disconnect}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-3 bottom-3 z-40 flex justify-center sm:inset-x-auto sm:right-5 sm:bottom-5 sm:justify-end">
          <div className="pointer-events-auto w-full max-w-md">
            <Alert kind={toast.kind} onClose={toast.close}>
              {toast.text}
            </Alert>
          </div>
        </div>
      )}
    </div>
  )
}
