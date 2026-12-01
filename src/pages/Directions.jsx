import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useLiveShare } from '../context/LiveShareContext'
import { Link } from 'react-router-dom'
import { distanceMeters, fetchRoute, formatDistance, formatDuration, googleMapsDirections, searchPlaces, useGeolocation } from '../lib/geo'
import { initials, timeAgo } from '../lib/format'
import { BaseMap, ClickToPlace, DEFAULT_CENTER, FitPoints, FlyTo, InvalidateSize, PointMarker, RouteLine, icons } from '../components/MapParts'
import { CrosshairIcon, NavigateIcon } from '../components/Icons'
import { Loader } from '../components/RequireAuth'

/** Anyone can use Directions; live sharing with contacts needs an account. */
export default function Directions() {
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  return user ? <ContactsDirections /> : <GuestDirections />
}

function DirectionsBanner({ text }) {
  return (
    <header className="dir-banner">
      <span className="live-badge"><i /> LIVE GPS · FREE</span>
      <h1>Directions &amp; Live Location</h1>
      <p>{text}</p>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* No account: free GPS, directions to any place, share a location link */
/* ------------------------------------------------------------------ */
function GuestDirections() {
  const { position: me, errorText } = useGeolocation(true)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [dest, setDest] = useState(null)
  const [route, setRoute] = useState(null)
  const [flyKey, setFlyKey] = useState(0)
  const [shareMsg, setShareMsg] = useState('')
  const routeFrom = useRef(null)

  useEffect(() => {
    if (!me || !dest) {
      routeFrom.current = null
      setRoute(null)
      return undefined
    }
    if (routeFrom.current && routeFrom.current.dest === dest && distanceMeters(routeFrom.current.me, me) < 40) return undefined
    routeFrom.current = { me, dest }
    const ctrl = new AbortController()
    let done = false
    fetchRoute(me, dest, ctrl.signal).then((r) => {
      done = true
      setRoute(r)
    })
    return () => {
      if (!done) {
        ctrl.abort()
        routeFrom.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.lat, me?.lng, dest])

  const search = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    setSearching(true)
    setResults(await searchPlaces(query, me))
    setSearching(false)
  }

  const pick = (place) => {
    setDest(place)
    setResults(null)
    setQuery(place.name.split(',')[0])
  }

  const shareLocation = async () => {
    if (!me) return
    const url = `https://www.google.com/maps?q=${me.lat.toFixed(6)},${me.lng.toFixed(6)}`
    const text = `📍 My location (±${formatDistance(me.accuracy)}) — sent from Fuel Up`
    setShareMsg('')
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My location', text, url })
        return
      }
      await navigator.clipboard.writeText(`${text}\n${url}`)
      setShareMsg('Location link copied — paste it in any chat.')
    } catch (err) {
      if (err?.name !== 'AbortError') setShareMsg(`Copy this link: ${url}`)
    }
  }

  const straight = me && dest ? distanceMeters(me, dest) : null
  const fitKey = `${dest ? `${dest.lat},${dest.lng}` : 'none'}-${me ? 1 : 0}`

  return (
    <div className="page">
      <DirectionsBanner text="Free GPS — no account needed. Search a place or tap the map to get directions from where you are." />

      <form className="card search-row" onSubmit={search}>
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Where to? e.g. Kampala Road, Shell Kololo" />
        <button className="btn primary" disabled={searching}>{searching ? '…' : 'Search'}</button>
      </form>
      {results && (
        <div className="card">
          {results.length === 0 && <p className="muted small">No places found. Try another name, or tap the map.</p>}
          <div className="thread-list">
            {results.map((p) => (
              <button key={`${p.lat},${p.lng}`} className="thread-item" onClick={() => pick(p)}>
                <div className="thread-main">
                  <strong>📍 {p.name.split(',')[0]}</strong>
                  <span>{p.name}</span>
                </div>
                {me && <span className="muted small">{formatDistance(distanceMeters(me, p))}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {errorText && <div className="alert error">{errorText}</div>}

      <div className="map-wrap">
        <BaseMap center={me || DEFAULT_CENTER} zoom={me ? 16 : 12} height={340}>
          <InvalidateSize />
          <FitPoints points={[me, dest]} fitKey={fitKey} />
          <FlyTo point={me} trigger={flyKey} />
          <ClickToPlace onPlace={(p) => setDest({ ...p, name: 'Dropped pin' })} />
          <RouteLine coords={route?.coords || (me && dest ? [[me.lat, me.lng], [dest.lat, dest.lng]] : null)} />
          {me && <PointMarker point={me} icon={icons.me} label="You" />}
          {dest && <PointMarker point={dest} icon={icons.destination} label={dest.name} showAccuracy={false} />}
        </BaseMap>
        <button className="map-fab" onClick={() => setFlyKey((k) => k + 1)} aria-label="Center on me" disabled={!me}>
          <CrosshairIcon />
        </button>
      </div>

      {(me || !errorText) && (
        <p className="muted small center">
          {me
            ? `Your position: ${me.lat.toFixed(6)}, ${me.lng.toFixed(6)} (±${formatDistance(me.accuracy)})`
            : '📡 Finding your exact GPS position…'}
        </p>
      )}

      {dest && (
        <div className="eta-bar">
          <div>
            <span className="muted small">Distance</span>
            <strong>{me ? formatDistance(route?.distance ?? straight) : '—'}</strong>
          </div>
          <div>
            <span className="muted small">Drive time</span>
            <strong>{me ? formatDuration(route?.duration ?? (straight != null ? straight / 10 : null)) : '—'}</strong>
          </div>
          <a className="btn small primary" href={googleMapsDirections(dest, me)} target="_blank" rel="noreferrer">
            <NavigateIcon width={14} height={14} /> Go
          </a>
        </div>
      )}

      <div className="card stack">
        <h3>Share my location</h3>
        <p className="muted small">Send your exact GPS position to anyone (WhatsApp, SMS…). They can open it in Google Maps.</p>
        <button className="btn primary" onClick={shareLocation} disabled={!me}>📤 Share my location</button>
        {shareMsg && <div className="alert success">{shareMsg}</div>}
      </div>

      <div className="card stack">
        <h3>Live location with people you know</h3>
        <p className="muted small">Want to see each other move on the map, live? Both of you need a free Fuel Up account.</p>
        <Link className="btn" to="/signin?next=/directions">Sign in / Create account</Link>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Signed in: live location sharing between accepted contacts          */
/* ------------------------------------------------------------------ */
function ContactsDirections() {
  const { user } = useAuth()
  const live = useLiveShare()
  const local = useGeolocation(!live.sharing)
  const me = live.sharing ? live.position : local.position
  const gpsError = live.sharing ? live.errorText : local.errorText

  const [shares, setShares] = useState([])
  const [people, setPeople] = useState({})
  const [locations, setLocations] = useState({})
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [selected, setSelected] = useState(null)
  const [route, setRoute] = useState(null)
  const [flyKey, setFlyKey] = useState(0)
  const routeFrom = useRef(null)
  const [, tick] = useState(0)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('location_shares').select('*').order('created_at', { ascending: false })
    if (error) return setErr(errText(error))
    setShares(data || [])
    const otherIds = [...new Set((data || []).map((s) => (s.requester_id === user.id ? s.addressee_id : s.requester_id)))]
    if (otherIds.length) {
      const { data: ps } = await supabase.from('profiles').select('id,full_name,email,phone').in('id', otherIds)
      setPeople(Object.fromEntries((ps || []).map((p) => [p.id, p])))
      const { data: locs } = await supabase.from('live_locations').select('*').in('user_id', otherIds)
      setLocations(Object.fromEntries((locs || []).map((l) => [l.user_id, l])))
    } else {
      setPeople({})
      setLocations({})
    }
  }, [user.id])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`directions-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'location_shares' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_locations' }, (p) => {
        const row = p.new
        if (!row?.user_id || row.user_id === user.id) return
        setLocations((prev) => ({ ...prev, [row.user_id]: row }))
      })
      .subscribe()
    const t = setInterval(() => tick((n) => n + 1), 10000)
    // A contact who stops sharing becomes invisible (no realtime event reaches us), so re-check regularly.
    const r = setInterval(load, 30000)
    return () => {
      clearInterval(t)
      clearInterval(r)
      supabase.removeChannel(ch)
    }
  }, [load, user.id])

  const accepted = shares.filter((s) => s.status === 'accepted')
  const incoming = shares.filter((s) => s.status === 'pending' && s.addressee_id === user.id)
  const outgoing = shares.filter((s) => s.status === 'pending' && s.requester_id === user.id)
  const otherOf = (s) => (s.requester_id === user.id ? s.addressee_id : s.requester_id)

  const friendLoc = selected ? locations[selected] : null
  const friendPos = friendLoc && friendLoc.sharing ? { lat: friendLoc.lat, lng: friendLoc.lng, accuracy: friendLoc.accuracy } : null

  useEffect(() => {
    if (!me || !friendPos) {
      routeFrom.current = null
      setRoute(null)
      return undefined
    }
    if (routeFrom.current && distanceMeters(routeFrom.current.me, me) < 40 && distanceMeters(routeFrom.current.friend, friendPos) < 40) return undefined
    routeFrom.current = { me, friend: friendPos }
    const ctrl = new AbortController()
    let done = false
    fetchRoute(me, friendPos, ctrl.signal).then((r) => {
      done = true
      setRoute(r)
    })
    return () => {
      if (!done) {
        ctrl.abort()
        routeFrom.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.lat, me?.lng, friendPos?.lat, friendPos?.lng])

  const request = async (e) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    const { data, error } = await supabase.rpc('request_location_share', { p_email: email.trim() })
    if (error) return setErr(errText(error))
    setEmail('')
    setMsg(data === 'accepted' ? 'You are now connected — you can see each other.' : 'Request sent. They must accept it in their Directions page.')
    load()
  }

  const accept = async (id) => {
    const { error } = await supabase.from('location_shares').update({ status: 'accepted' }).eq('id', id)
    if (error) setErr(errText(error))
    load()
  }
  const remove = async (id) => {
    const { error } = await supabase.from('location_shares').delete().eq('id', id)
    if (error) setErr(errText(error))
    if (selected && shares.find((s) => s.id === id && otherOf(s) === selected)) setSelected(null)
    load()
  }

  const fitKey = useMemo(() => `${selected || 'none'}-${friendPos ? 1 : 0}-${me ? 1 : 0}`, [selected, friendPos, me])
  const straight = me && friendPos ? distanceMeters(me, friendPos) : null

  return (
    <div className="page">
      <DirectionsBanner text="Share your live location with people you know and get directions to each other — free." />

      <div className={`card share-toggle ${live.sharing ? 'on' : ''}`}>
        <div className="grow">
          <strong>{live.sharing ? '🟢 Sharing your live location' : '⚪ Location sharing is off'}</strong>
          <span className="muted small">
            {live.sharing
              ? live.lastSentAt
                ? `Last sent ${timeAgo(live.lastSentAt)} · accuracy ±${formatDistance(live.position?.accuracy)}`
                : 'Getting GPS fix…'
              : 'Only your accepted contacts can see you, only while sharing is on.'}
          </span>
          {live.sendError && <span className="error-text small">{live.sendError}</span>}
        </div>
        <button className={`btn ${live.sharing ? 'ghost danger' : 'primary'}`} onClick={live.sharing ? live.stop : live.start}>
          {live.sharing ? 'Stop' : 'Start'}
        </button>
      </div>

      {gpsError && <div className="alert error">{gpsError}</div>}

      <div className="map-wrap">
        <BaseMap center={me || DEFAULT_CENTER} zoom={me ? 16 : 12} height={320}>
          <InvalidateSize />
          <FitPoints points={[me, friendPos]} fitKey={fitKey} />
          <FlyTo point={me} trigger={flyKey} />
          <RouteLine coords={route?.coords || (me && friendPos ? [[me.lat, me.lng], [friendPos.lat, friendPos.lng]] : null)} />
          {me && <PointMarker point={me} icon={icons.me} label="You" />}
          {friendPos && <PointMarker point={friendPos} icon={icons.friend} label={people[selected]?.full_name || 'Contact'} />}
        </BaseMap>
        <button className="map-fab" onClick={() => setFlyKey((k) => k + 1)} aria-label="Center on me" disabled={!me}>
          <CrosshairIcon />
        </button>
      </div>

      {me && (
        <p className="muted small center">
          Your position: {me.lat.toFixed(6)}, {me.lng.toFixed(6)} (±{formatDistance(me.accuracy)})
        </p>
      )}

      {selected && (
        <div className="eta-bar">
          <div>
            <span className="muted small">{people[selected]?.full_name || 'Contact'}</span>
            <strong>{friendPos ? formatDistance(route?.distance ?? straight) : 'Not sharing'}</strong>
          </div>
          <div>
            <span className="muted small">Drive time</span>
            <strong>{friendPos ? formatDuration(route?.duration ?? (straight != null ? straight / 10 : null)) : '—'}</strong>
          </div>
          {friendPos && (
            <a className="btn small primary" href={googleMapsDirections(friendPos, me)} target="_blank" rel="noreferrer">
              <NavigateIcon width={14} height={14} /> Go
            </a>
          )}
        </div>
      )}

      <div className="card">
        <h3>People</h3>
        {accepted.length === 0 && <p className="muted small">No contacts yet. Add someone by their Fuel Up e-mail below.</p>}
        <div className="thread-list">
          {accepted.map((s) => {
            const id = otherOf(s)
            const p = people[id]
            const loc = locations[id]
            const isLive = loc?.sharing && Date.now() - new Date(loc.updated_at).getTime() < 5 * 60 * 1000
            return (
              <div key={s.id} className={`thread-item ${selected === id ? 'selected' : ''}`}>
                <button className="thread-click" onClick={() => setSelected(id)}>
                  <div className="chat-avatar">{initials(p?.full_name, p?.email)}</div>
                  <div className="thread-main">
                    <strong>{p?.full_name || p?.email || 'Contact'}</strong>
                    <span>
                      {loc?.sharing
                        ? `${isLive ? '🟢 Live' : '🟡 Last seen'} · ${timeAgo(loc.updated_at)}${me ? ` · ${formatDistance(distanceMeters(me, loc))} away` : ''}`
                        : '⚪ Not sharing right now'}
                    </span>
                  </div>
                </button>
                <button className="btn small ghost danger" onClick={() => remove(s.id)}>Remove</button>
              </div>
            )
          })}
        </div>
      </div>

      {incoming.length > 0 && (
        <div className="card">
          <h3>Requests for you</h3>
          {incoming.map((s) => {
            const p = people[s.requester_id]
            return (
              <div key={s.id} className="row-between request-row">
                <span><strong>{p?.full_name || p?.email || 'Someone'}</strong> wants to share locations</span>
                <span className="btn-row tight">
                  <button className="btn small primary" onClick={() => accept(s.id)}>Accept</button>
                  <button className="btn small ghost" onClick={() => remove(s.id)}>Decline</button>
                </span>
              </div>
            )
          })}
        </div>
      )}

      <form className="card stack" onSubmit={request}>
        <h3>Add a person</h3>
        <label className="field">
          <span>Their Fuel Up account e-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="friend@example.com" required />
        </label>
        <button className="btn primary">Send request</button>
        {outgoing.length > 0 && (
          <div className="small muted">
            Waiting for:{' '}
            {outgoing.map((s) => (
              <span key={s.id} className="pill">
                {people[s.addressee_id]?.email || '…'}{' '}
                <button type="button" className="link-btn" onClick={() => remove(s.id)}>✕</button>
              </span>
            ))}
          </div>
        )}
        {msg && <div className="alert success">{msg}</div>}
        {err && <div className="alert error">{err}</div>}
      </form>
    </div>
  )
}
