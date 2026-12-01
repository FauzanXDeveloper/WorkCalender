import { useState } from 'react'
import type { Settings } from '../lib/types'
import { Alert } from './Alert'
import { Modal } from './Modal'

interface Props {
  settings: Settings
  error: string | null
  busy: boolean
  onSave: (settings: Settings) => void
  onChangePassphrase: (passphrase: string) => Promise<void>
  onDisconnect: () => void
  onClose: () => void
}

const SECRETS = [
  ['GMAIL_USER', 'the Gmail address that sends the reminders'],
  ['GMAIL_APP_PASSWORD', 'a 16-character Google App Password'],
  ['TASKS_PASSPHRASE', 'the same passphrase you use here'],
  ['NOTIFY_EMAIL', 'repository variable — where reminders are sent'],
]

export function SettingsDialog({
  settings,
  error,
  busy,
  onSave,
  onChangePassphrase,
  onDisconnect,
  onClose,
}: Props) {
  const [owner, setOwner] = useState(settings.owner)
  const [repo, setRepo] = useState(settings.repo)
  const [branch, setBranch] = useState(settings.branch)
  const [pat, setPat] = useState(settings.pat)

  const [nextPassphrase, setNextPassphrase] = useState('')
  const [confirmPassphrase, setConfirmPassphrase] = useState('')
  const [passphraseError, setPassphraseError] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)

  const applyPassphrase = async () => {
    setPassphraseError(null)
    if (nextPassphrase.length < 8) {
      setPassphraseError('Use at least 8 characters.')
      return
    }
    if (nextPassphrase !== confirmPassphrase) {
      setPassphraseError('The two passphrases do not match.')
      return
    }
    setChanging(true)
    try {
      await onChangePassphrase(nextPassphrase)
      setNextPassphrase('')
      setConfirmPassphrase('')
    } catch (caught) {
      setPassphraseError(
        caught instanceof Error ? caught.message : 'Could not change the passphrase.',
      )
    } finally {
      setChanging(false)
    }
  }

  return (
    <Modal
      onClose={onClose}
      title="Settings"
      subtitle="Connection details are stored in this browser only."
      size="lg"
      footer={
        <>
          <button
            type="button"
            className="btn-ghost text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            onClick={() => {
              if (window.confirm('Disconnect this browser from the repo? Your tasks stay on GitHub.')) {
                onDisconnect()
                onClose()
              }
            }}
          >
            Disconnect
          </button>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() =>
                onSave({
                  owner: owner.trim(),
                  repo: repo.trim(),
                  branch: branch.trim() || 'main',
                  pat: pat.trim(),
                })
              }
            >
              {busy ? 'Saving…' : 'Save & reconnect'}
            </button>
          </div>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="set-owner">
              Owner
            </label>
            <input
              id="set-owner"
              className="field"
              value={owner}
              onChange={(event) => setOwner(event.target.value)}
              spellCheck={false}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-repo">
              Repository
            </label>
            <input
              id="set-repo"
              className="field"
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
              spellCheck={false}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="set-branch">
            Branch
          </label>
          <input
            id="set-branch"
            className="field"
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            spellCheck={false}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="set-pat">
            Access token
          </label>
          <input
            id="set-pat"
            type="password"
            className="field font-mono"
            value={pat}
            onChange={(event) => setPat(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {error && <Alert>{error}</Alert>}

        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <h3 className="text-xs font-semibold tracking-[0.06em] text-slate-500 uppercase dark:text-slate-400">
            Change passphrase
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Re-encrypts <code>data/tasks.json</code> with a new key. Right after
            saving, set the <code>TASKS_PASSPHRASE</code> secret to the same
            value or the email reminders will stop working.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              type="password"
              className="field"
              placeholder="New passphrase"
              value={nextPassphrase}
              onChange={(event) => setNextPassphrase(event.target.value)}
              autoComplete="new-password"
            />
            <input
              type="password"
              className="field"
              placeholder="Confirm passphrase"
              value={confirmPassphrase}
              onChange={(event) => setConfirmPassphrase(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <button
            type="button"
            className="btn-outline mt-2"
            disabled={changing}
            onClick={() => void applyPassphrase()}
          >
            {changing ? 'Re-encrypting…' : 'Change passphrase'}
          </button>
          {passphraseError && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {passphraseError}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
          <h3 className="text-xs font-semibold tracking-[0.06em] text-slate-500 uppercase dark:text-slate-400">
            Reminder pipeline
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Add these under{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Settings → Secrets and variables → Actions
            </span>{' '}
            in the repository. The workflow runs every 15 minutes.
          </p>
          <ul className="mt-3 space-y-1.5">
            {SECRETS.map(([name, description]) => (
              <li key={name} className="flex flex-wrap items-baseline gap-x-2 text-xs">
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-indigo-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-slate-700">
                  {name}
                </code>
                <span className="text-slate-500 dark:text-slate-400">{description}</span>
              </li>
            ))}
          </ul>
          <a
            href={`https://github.com/${settings.owner}/${settings.repo}/settings/secrets/actions`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Open repository secrets ↗
          </a>
        </div>
      </div>
    </Modal>
  )
}
