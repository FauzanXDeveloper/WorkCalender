import { useState, type ReactNode } from 'react'
import type { Settings } from '../lib/types'
import { Alert } from './Alert'
import { IconKey, IconLock } from './icons'

function Shell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/10"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 right-0 h-[24rem] w-[24rem] rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-500/6"
      />

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-black text-white shadow-lg shadow-indigo-500/25">
            WC
          </div>
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
        <div className="card p-6 sm:p-7">{children}</div>
        <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
          WorkCalender · data lives in your GitHub repo, encrypted
        </p>
      </div>
    </div>
  )
}

interface ConnectProps {
  initial: Settings | null
  error: string | null
  busy: boolean
  onSubmit: (settings: Settings) => void
}

export function ConnectScreen({ initial, error, busy, onSubmit }: ConnectProps) {
  const [owner, setOwner] = useState(initial?.owner ?? 'FauzanXDeveloper')
  const [repo, setRepo] = useState(initial?.repo ?? 'WorkCalender')
  const [branch, setBranch] = useState(initial?.branch ?? 'main')
  const [pat, setPat] = useState(initial?.pat ?? '')

  return (
    <Shell
      title="Connect your repository"
      subtitle="The calendar is stored as an encrypted file in a GitHub repo."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          const value = { owner: owner.trim(), repo: repo.trim(), branch: branch.trim() || 'main', pat: pat.trim() }
          if (!value.owner || !value.repo || !value.pat) return
          onSubmit(value)
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="owner">
              Owner
            </label>
            <input
              id="owner"
              className="field"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="repo">
              Repository
            </label>
            <input
              id="repo"
              className="field"
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="branch">
            Branch
          </label>
          <input
            id="branch"
            className="field"
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="pat">
            Fine-grained access token
          </label>
          <input
            id="pat"
            type="password"
            className="field font-mono"
            value={pat}
            onChange={(event) => setPat(event.target.value)}
            placeholder="github_pat_..."
            autoComplete="off"
            spellCheck={false}
          />
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Grant it access to <strong>only this repository</strong> with{' '}
            <strong>Contents: Read and write</strong>. It is kept in your
            browser's local storage and never committed.
          </p>
        </div>

        {error && <Alert onClose={undefined}>{error}</Alert>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Connecting…' : 'Connect repository'}
        </button>

        <a
          href="https://github.com/settings/personal-access-tokens/new"
          target="_blank"
          rel="noreferrer"
          className="block text-center text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Create a fine-grained token ↗
        </a>
      </form>
    </Shell>
  )
}

interface PassphraseProps {
  mode: 'create' | 'unlock'
  error: string | null
  busy: boolean
  onSubmit: (passphrase: string, remember: boolean) => void
  onDisconnect: () => void
}

export function PassphraseScreen({
  mode,
  error,
  busy,
  onSubmit,
  onDisconnect,
}: PassphraseProps) {
  const [passphrase, setPassphrase] = useState('')
  const [confirm, setConfirm] = useState('')
  const [remember, setRemember] = useState(mode === 'create')
  const [localError, setLocalError] = useState<string | null>(null)

  const creating = mode === 'create'

  return (
    <Shell
      title={creating ? 'Protect your calendar' : 'Unlock your calendar'}
      subtitle={
        creating
          ? 'Choose a passphrase to encrypt every task before it is committed.'
          : 'Your tasks are encrypted with a passphrase only you know.'
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          setLocalError(null)
          if (creating && passphrase.length < 8) {
            setLocalError('Use at least 8 characters.')
            return
          }
          if (creating && passphrase !== confirm) {
            setLocalError('The two passphrases do not match.')
            return
          }
          if (!passphrase) return
          onSubmit(passphrase, remember)
        }}
      >
        <div>
          <label className="field-label" htmlFor="passphrase">
            Passphrase
          </label>
          <div className="relative">
            <IconKey className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="passphrase"
              type="password"
              className="field pl-9"
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              autoComplete={creating ? 'new-password' : 'current-password'}
              autoFocus
            />
          </div>
        </div>

        {creating && (
          <div>
            <label className="field-label" htmlFor="confirm">
              Confirm passphrase
            </label>
            <div className="relative">
              <IconLock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="confirm"
                type="password"
                className="field pl-9"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600"
          />
          Remember for this browser session
        </label>

        {creating && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            There is no password reset. If you lose this passphrase, the
            encrypted file cannot be recovered.
          </p>
        )}

        {(localError || error) && (
          <Alert>{localError ?? error}</Alert>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Working…' : creating ? 'Encrypt calendar' : 'Unlock'}
        </button>

        <button
          type="button"
          onClick={onDisconnect}
          className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          Use a different repository
        </button>
      </form>
    </Shell>
  )
}

export function BootScreen() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500 dark:border-slate-800 dark:border-t-indigo-400" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Reading from GitHub…
        </p>
      </div>
    </div>
  )
}
