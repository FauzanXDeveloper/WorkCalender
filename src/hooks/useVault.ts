import { useCallback, useEffect, useRef, useState } from 'react'
import {
  deriveKey,
  decryptDoc,
  decryptWithKey,
  encryptDoc,
  exportKey,
  importKey,
  isEncrypted,
  newSalt,
} from '../../shared/crypto.mjs'
import { ConflictError, getFile, putFile, verifyRepository } from '../lib/github'
import type { Envelope, Settings, Task, TaskDoc } from '../lib/types'

export const TASKS_PATH = 'data/tasks.json'
const SETTINGS_KEY = 'wc.settings'
const SESSION_KEY = 'wc.session'

export type Phase =
  | 'boot'
  | 'needs-settings'
  | 'needs-passphrase'
  | 'locked'
  | 'ready'

function loadSettings(): Settings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.owner || !parsed?.repo || !parsed?.pat) return null
    return {
      owner: String(parsed.owner),
      repo: String(parsed.repo),
      branch: String(parsed.branch || 'main'),
      pat: String(parsed.pat),
    }
  } catch {
    return null
  }
}

function friendly(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}

async function rememberSession(key: CryptoKey) {
  try {
    sessionStorage.setItem(SESSION_KEY, await exportKey(key))
  } catch {
    /* session storage can be unavailable in private mode */
  }
}

export function useVault() {
  const [settings, setSettings] = useState<Settings | null>(loadSettings)
  const [phase, setPhase] = useState<Phase>('boot')
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [syncedAt, setSyncedAt] = useState<Date | null>(null)

  const shaRef = useRef<string | null>(null)
  const keyRef = useRef<CryptoKey | null>(null)
  const saltRef = useRef<string | null>(null)
  const envelopeRef = useRef<Envelope | null>(null)
  const pendingRef = useRef<TaskDoc | null>(null)
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const inflightRef = useRef(0)
  const noticeTimer = useRef<number | undefined>(undefined)

  const flash = useCallback((message: string) => {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2600)
  }, [])

  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  const bootstrap = useCallback(async (active: Settings) => {
    setPhase('boot')
    setError(null)
    try {
      const file = await getFile(active, TASKS_PATH)
      if (!file) {
        pendingRef.current = { version: 1, tasks: [] }
        shaRef.current = null
        setPhase('needs-passphrase')
        return
      }

      shaRef.current = file.sha
      const doc = JSON.parse(file.content)

      if (!isEncrypted(doc)) {
        pendingRef.current = doc as TaskDoc
        setPhase('needs-passphrase')
        return
      }

      envelopeRef.current = doc as Envelope
      let key = keyRef.current
      if (!key) {
        const savedKey = sessionStorage.getItem(SESSION_KEY)
        if (savedKey) {
          try {
            key = await importKey(savedKey)
          } catch {
            sessionStorage.removeItem(SESSION_KEY)
          }
        }
      }

      if (key) {
        try {
          const plain = await decryptWithKey<TaskDoc>(doc, key)
          keyRef.current = key
          saltRef.current = doc.kdf.salt
          setTasks(plain.tasks ?? [])
          setSyncedAt(new Date())
          setPhase('ready')
          return
        } catch {
          keyRef.current = null
          sessionStorage.removeItem(SESSION_KEY)
        }
      }

      setPhase('locked')
    } catch (caught) {
      setError(friendly(caught))
      setPhase('needs-settings')
    }
  }, [])

  useEffect(() => {
    if (settings) void bootstrap(settings)
    else setPhase('needs-settings')
  }, [bootstrap, settings])

  const connect = useCallback(
    async (next: Settings) => {
      setError(null)
      try {
        await verifyRepository(next)
      } catch (caught) {
        setError(friendly(caught))
        throw caught
      }

      const repoChanged =
        !settings ||
        settings.owner !== next.owner ||
        settings.repo !== next.repo ||
        settings.branch !== next.branch

      if (repoChanged) {
        // Never reuse a key derived for a different repository.
        keyRef.current = null
        saltRef.current = null
        envelopeRef.current = null
        pendingRef.current = null
        shaRef.current = null
        sessionStorage.removeItem(SESSION_KEY)
      }

      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      setSettings(next)
      flash('Repository connected')
    },
    [flash, settings],
  )

  const rememberKey = useCallback(async (key: CryptoKey, keep: boolean) => {
    if (keep) await rememberSession(key)
    else sessionStorage.removeItem(SESSION_KEY)
  }, [])

  /** First run: turn the plaintext seed file into an encrypted one. */
  const createVault = useCallback(
    async (passphrase: string) => {
      if (!settings) return
      setError(null)
      setSaving(true)
      try {
        const salt = newSalt()
        const key = await deriveKey(passphrase, salt)
        const doc = pendingRef.current ?? { version: 1, tasks: [] }
        const envelope = await encryptDoc(doc, key, salt)
        const written = await putFile(
          settings,
          TASKS_PATH,
          JSON.stringify(envelope, null, 2) + '\n',
          shaRef.current,
          'chore: initialize encrypted work calendar',
        )
        shaRef.current = written.sha
        keyRef.current = key
        saltRef.current = salt
        await rememberKey(key, true)
        setTasks(doc.tasks ?? [])
        setSyncedAt(new Date())
        setPhase('ready')
        flash('Calendar encrypted and saved')
      } catch (caught) {
        setError(friendly(caught))
      } finally {
        setSaving(false)
      }
    },
    [flash, rememberKey, settings],
  )

  const unlock = useCallback(
    async (passphrase: string, keep: boolean) => {
      const envelope = envelopeRef.current
      if (!envelope) return
      setError(null)
      setSaving(true)
      try {
        const doc = await decryptDoc<TaskDoc>(envelope, passphrase)
        const key = await deriveKey(
          passphrase,
          envelope.kdf.salt,
          envelope.kdf.iterations,
        )
        keyRef.current = key
        saltRef.current = envelope.kdf.salt
        await rememberKey(key, keep)
        setTasks(doc.tasks ?? [])
        setSyncedAt(new Date())
        setPhase('ready')
      } catch {
        setError('That passphrase did not decrypt the calendar. Try again.')
      } finally {
        setSaving(false)
      }
    },
    [rememberKey],
  )

  const persist = useCallback(async (next: Task[], message: string) => {
    const active = settings
    const key = keyRef.current
    const salt = saltRef.current
    if (!active || !key || !salt) throw new Error('The calendar is locked.')

    const envelope = await encryptDoc({ version: 1, tasks: next }, key, salt)
    const body = JSON.stringify(envelope, null, 2) + '\n'

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const written = await putFile(
          active,
          TASKS_PATH,
          body,
          shaRef.current,
          message,
        )
        shaRef.current = written.sha
        setSyncedAt(new Date())
        return
      } catch (caught) {
        if (caught instanceof ConflictError && attempt < 2) {
          const latest = await getFile(active, TASKS_PATH)
          shaRef.current = latest?.sha ?? null
          continue
        }
        throw caught
      }
    }
    throw new Error('Could not save after 3 attempts.')
  }, [settings])

  const saveTasks = useCallback(
    (next: Task[], message: string) => {
      setTasks(next)
      setSaving(true)
      inflightRef.current += 1
      const settle = () => {
        inflightRef.current = Math.max(0, inflightRef.current - 1)
        if (inflightRef.current === 0) setSaving(false)
      }
      const run = queueRef.current.then(() => persist(next, message))
      queueRef.current = run.catch(() => undefined)
      run
        .then(() => {
          settle()
          flash('Saved to GitHub')
        })
        .catch((caught) => {
          settle()
          setError(friendly(caught))
        })
    },
    [flash, persist],
  )

  /**
   * Pulls a newer revision from GitHub without a toast or a spinner. Skipped
   * while a local write is in flight so the optimistic state is never clobbered.
   */
  const syncSilently = useCallback(async () => {
    const active = settings
    const key = keyRef.current
    if (!active || !key || inflightRef.current > 0) return
    if (document.visibilityState !== 'visible') return

    try {
      const file = await getFile(active, TASKS_PATH)
      if (!file || file.sha === shaRef.current) return
      const doc = JSON.parse(file.content)
      if (!isEncrypted(doc)) return
      const plain = await decryptWithKey<TaskDoc>(doc, key)
      shaRef.current = file.sha
      setTasks(plain.tasks ?? [])
      setSyncedAt(new Date())
    } catch {
      // Background sync is best effort: stay quiet and retry on the next tick.
    }
  }, [settings])

  useEffect(() => {
    if (phase !== 'ready' || !settings) return

    const timer = window.setInterval(() => {
      void syncSilently()
    }, 60_000)

    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncSilently()
    }
    const onFocus = () => void syncSilently()

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocus)
    }
  }, [phase, settings, syncSilently])

  /**
   * Re-encrypts the current tasks with a new passphrase and a fresh salt, then
   * makes the new key active. Reminders keep working as long as the
   * TASKS_PASSPHRASE secret is updated to the same value.
   */
  const changePassphrase = useCallback(
    async (nextPassphrase: string) => {
      const active = settings
      if (!active) throw new Error('No repository connected.')
      if (!keyRef.current) throw new Error('Unlock the calendar first.')

      const salt = newSalt()
      const key = await deriveKey(nextPassphrase, salt)
      const envelope = await encryptDoc({ version: 1, tasks }, key, salt)
      const body = JSON.stringify(envelope, null, 2) + '\n'

      let written = false
      for (let attempt = 0; attempt < 3 && !written; attempt++) {
        try {
          const result = await putFile(
            active,
            TASKS_PATH,
            body,
            shaRef.current,
            'chore: rotate passphrase',
          )
          shaRef.current = result.sha
          written = true
        } catch (caught) {
          if (caught instanceof ConflictError && attempt < 2) {
            const latest = await getFile(active, TASKS_PATH)
            shaRef.current = latest?.sha ?? null
            continue
          }
          throw caught
        }
      }
      if (!written) throw new Error('Could not save after 3 attempts.')

      keyRef.current = key
      saltRef.current = salt
      envelopeRef.current = envelope as unknown as Envelope
      await rememberKey(key, true)
      setSyncedAt(new Date())
      flash('Passphrase changed — update TASKS_PASSPHRASE in GitHub')
    },
    [flash, rememberKey, settings, tasks],
  )

  const refresh = useCallback(async () => {
    if (!settings) return
    const before = shaRef.current
    await bootstrap(settings)
    if (before !== null && shaRef.current === before) flash('Already up to date')
  }, [bootstrap, flash, settings])

  const lock = useCallback(() => {
    keyRef.current = null
    saltRef.current = null
    sessionStorage.removeItem(SESSION_KEY)
    setTasks([])
    setPhase('locked')
  }, [])

  const disconnect = useCallback(() => {
    localStorage.removeItem(SETTINGS_KEY)
    sessionStorage.removeItem(SESSION_KEY)
    keyRef.current = null
    saltRef.current = null
    envelopeRef.current = null
    pendingRef.current = null
    shaRef.current = null
    setSettings(null)
    setTasks([])
    setPhase('needs-settings')
    setError(null)
  }, [])

  return {
    settings,
    phase,
    tasks,
    error,
    notice,
    saving,
    syncedAt,
    connect,
    createVault,
    unlock,
    changePassphrase,
    saveTasks,
    refresh,
    lock,
    disconnect,
    clearError: () => setError(null),
    clearNotice: () => setNotice(null),
  }
}

export type Vault = ReturnType<typeof useVault>
