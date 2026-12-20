import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckIcon, FuelIcon, ChatIcon, CloseIcon } from './Icons'

const LIFETIME = 6000

/** Visible notification banners at the top of the screen (new messages, order updates, "message sent"). */
export default function Toaster() {
  const [toasts, setToasts] = useState([])
  const navigate = useNavigate()
  const nextId = useRef(1)

  useEffect(() => {
    const timers = new Set()
    const onToast = (e) => {
      const id = nextId.current++
      setToasts((list) => [...list.slice(-2), { id, ...e.detail }]) // keep at most 3
      const t = setTimeout(() => {
        setToasts((list) => list.filter((x) => x.id !== id))
        timers.delete(t)
      }, e.detail.quiet ? 2500 : LIFETIME)
      timers.add(t)
    }
    window.addEventListener('fuelup-toast', onToast)
    return () => {
      window.removeEventListener('fuelup-toast', onToast)
      timers.forEach(clearTimeout)
    }
  }, [])

  const close = (id) => setToasts((list) => list.filter((x) => x.id !== id))

  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast ${t.quiet ? 'quiet' : ''} kind-${t.kind}`}
          role={t.url ? 'button' : 'status'}
          tabIndex={t.url ? 0 : undefined}
          onClick={() => {
            if (t.url) navigate(t.url)
            close(t.id)
          }}
        >
          <span className="toast-icon">{t.quiet ? <CheckIcon width={18} height={18} /> : t.kind === 'order' ? <FuelIcon width={22} height={22} /> : <ChatIcon width={22} height={22} />}</span>
          <div className="toast-text">
            <strong>{t.title}</strong>
            {t.body && <span>{t.body}</span>}
          </div>
          <button
            className="toast-close"
            aria-label="Dismiss"
            onClick={(e) => {
              e.stopPropagation()
              close(t.id)
            }}
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>
      ))}
    </div>
  )
}
