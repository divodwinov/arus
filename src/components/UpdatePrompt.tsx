import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useToast } from './ui/Toast'

/** Registers the service worker; when a new version is deployed, offers a one-tap reload. */
export function UpdatePrompt() {
  const toast = useToast()
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // check for a new version every hour while the app stays open
      if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    if (needRefresh) toast({ message: 'A new version of Arus is ready', action: { label: 'Update', onClick: () => void updateServiceWorker(true) } }, 60_000)
  }, [needRefresh, toast, updateServiceWorker])

  return null
}
