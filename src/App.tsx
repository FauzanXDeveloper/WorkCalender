import { useState } from 'react'
import { BootScreen, ConnectScreen, PassphraseScreen } from './components/Gate'
import { Workspace } from './components/Workspace'
import { useVault } from './hooks/useVault'

type Theme = 'light' | 'dark'

export default function App() {
  const vault = useVault()
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  )

  const toggleTheme = () => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark'
      document.documentElement.classList.toggle('dark', next === 'dark')
      try {
        localStorage.setItem('wc.theme', next)
      } catch {
        /* ignore storage failures */
      }
      return next
    })
  }

  if (vault.phase === 'boot') return <BootScreen />

  if (vault.phase === 'needs-settings' || !vault.settings) {
    return (
      <ConnectScreen
        initial={vault.settings}
        error={vault.error}
        busy={vault.saving}
        onSubmit={(settings) => {
          void vault.connect(settings).catch(() => undefined)
        }}
      />
    )
  }

  if (vault.phase === 'needs-passphrase') {
    return (
      <PassphraseScreen
        mode="create"
        error={vault.error}
        busy={vault.saving}
        onSubmit={(passphrase) => void vault.createVault(passphrase)}
        onDisconnect={vault.disconnect}
      />
    )
  }

  if (vault.phase === 'locked') {
    return (
      <PassphraseScreen
        mode="unlock"
        error={vault.error}
        busy={vault.saving}
        onSubmit={(passphrase, remember) => void vault.unlock(passphrase, remember)}
        onDisconnect={vault.disconnect}
      />
    )
  }

  return <Workspace vault={vault} theme={theme} onToggleTheme={toggleTheme} />
}
