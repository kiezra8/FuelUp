import { useEffect, useState } from 'react'

// Capture the browser's install prompt as early as possible (this module is imported by App).
let deferredPrompt = null
const subscribers = new Set()
const notify = () => subscribers.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)

/**
 * "Install app" button: shown only when the browser can install Fuel Up
 * (Chrome/Edge/Android/desktop), or with Add-to-Home-Screen steps on iPhone/iPad.
 * Hidden once the app is installed.
 */
export default function InstallButton({ className = '' }) {
  const [, rerender] = useState(0)
  const [iosHelp, setIosHelp] = useState(false)

  useEffect(() => {
    const fn = () => rerender((n) => n + 1)
    subscribers.add(fn)
    return () => subscribers.delete(fn)
  }, [])

  if (isStandalone()) return null

  if (deferredPrompt) {
    return (
      <button
        type="button"
        className={`install-btn ${className}`}
        onClick={async () => {
          const p = deferredPrompt
          p.prompt()
          await p.userChoice.catch(() => null)
          deferredPrompt = null
          notify()
        }}
      >
        ⬇ Install app
      </button>
    )
  }

  if (isIOS()) {
    return (
      <span className={`install-wrap ${className}`}>
        <button type="button" className="install-btn" onClick={() => setIosHelp((v) => !v)}>
          ⬇ Install app
        </button>
        {iosHelp && (
          <span className="install-help" role="dialog">
            In Safari, tap <b>Share</b> <span aria-hidden="true">⎋</span> then <b>Add to Home Screen</b>.
            <button type="button" className="link-btn" onClick={() => setIosHelp(false)}>OK</button>
          </span>
        )}
      </span>
    )
  }

  return null
}
