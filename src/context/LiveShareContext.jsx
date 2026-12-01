import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { distanceMeters, useGeolocation } from '../lib/geo'

const LiveShareContext = createContext(null)

/**
 * Keeps sharing the user's live GPS position with their accepted contacts while
 * the app is open (on any page), until they switch it off.
 */
export function LiveShareProvider({ children }) {
  const { user } = useAuth()
  const key = user ? `fuelup-sharing-${user.id}` : null
  const [sharing, setSharing] = useState(false)
  const [lastSentAt, setLastSentAt] = useState(null)
  const [sendError, setSendError] = useState('')

  useEffect(() => {
    setSharing(key ? localStorage.getItem(key) === '1' : false)
  }, [key])

  const { position, error, errorText } = useGeolocation(Boolean(user && sharing))
  const lastSent = useRef(null)

  useEffect(() => {
    if (!user || !sharing || !position) return
    const prev = lastSent.current
    const moved = prev ? distanceMeters(prev, position) : Infinity
    const elapsed = prev ? Date.now() - prev.sentAt : Infinity
    // Send when moved ≥ 5 m, accuracy improved, or every 10 s as a heartbeat.
    if (moved < 5 && elapsed < 10000 && !(prev && position.accuracy < prev.accuracy - 5)) return
    lastSent.current = { ...position, sentAt: Date.now() }
    supabase
      .from('live_locations')
      .upsert({
        user_id: user.id,
        lat: position.lat,
        lng: position.lng,
        accuracy: position.accuracy,
        heading: position.heading,
        speed: position.speed,
        sharing: true,
        updated_at: new Date().toISOString(),
      })
      .then(({ error: e }) => {
        if (e) setSendError(e.message)
        else {
          setSendError('')
          setLastSentAt(new Date())
        }
      })
  }, [user, sharing, position])

  const start = useCallback(() => {
    if (!key) return
    localStorage.setItem(key, '1')
    lastSent.current = null
    setSharing(true)
  }, [key])

  const stop = useCallback(async () => {
    if (!key || !user) return
    localStorage.removeItem(key)
    setSharing(false)
    await supabase.from('live_locations').update({ sharing: false }).eq('user_id', user.id)
  }, [key, user])

  const value = useMemo(
    () => ({ sharing, start, stop, position, error, errorText, lastSentAt, sendError }),
    [sharing, start, stop, position, error, errorText, lastSentAt, sendError],
  )
  return <LiveShareContext.Provider value={value}>{children}</LiveShareContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLiveShare() {
  return useContext(LiveShareContext)
}
