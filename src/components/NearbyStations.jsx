import { useEffect, useMemo, useState } from 'react'
import { Marker, Popup } from 'react-leaflet'
import { fetchNearbyStations, formatDistance, googleMapsDirections } from '../lib/geo'
import { icons } from './MapParts'
import { FuelIcon, NavigateIcon, RefreshIcon, SearchIcon } from './Icons'

const RADII = [2000, 5000, 10000]

/** Loads fuel stations around `me`; reloads when the radius changes or on refresh(). */
export function useNearbyStations(me, radius) {
  const [stations, setStations] = useState(null) // null = loading / waiting for GPS
  const [failed, setFailed] = useState(false)
  const [nonce, setNonce] = useState(0)
  // Only look again after the user has moved ~300 m, so GPS jitter does not trigger new searches.
  const lat = me ? Math.round(me.lat * 300) / 300 : null
  const lng = me ? Math.round(me.lng * 300) / 300 : null

  useEffect(() => {
    if (lat == null) return undefined
    const ctrl = new AbortController()
    setStations(null)
    setFailed(false)
    fetchNearbyStations({ lat, lng }, radius, ctrl.signal).then((list) => {
      if (ctrl.signal.aborted) return
      if (list === null) setFailed(true)
      setStations(list || [])
    })
    return () => ctrl.abort()
  }, [lat, lng, radius, nonce])

  return { stations, failed, refresh: () => setNonce((n) => n + 1) }
}

/** Gold fuel pins on the map (put inside <BaseMap>). */
export function StationMarkers({ stations, onSelect }) {
  return (stations || []).map((s) => (
    <Marker key={s.id} position={[s.lat, s.lng]} icon={icons.station}>
      <Popup>
        <strong>{s.name}</strong>
        <br />
        {formatDistance(s.distance)} away
        {onSelect && (
          <>
            <br />
            <button type="button" className="link-btn" onClick={() => onSelect(s)}>Get directions</button>
          </>
        )}
      </Popup>
    </Marker>
  ))
}

/** Search + list of fuel stations near the user. `onSelect(station)` is called on "Directions"; without it a Google Maps link is used. */
export default function NearbyStations({ me, radius, setRadius, data, onSelect }) {
  const [filter, setFilter] = useState('')
  const { stations, failed, refresh } = data

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    const list = f ? (stations || []).filter((s) => `${s.name} ${s.brand} ${s.address}`.toLowerCase().includes(f)) : stations || []
    return list.slice(0, 12)
  }, [stations, filter])

  return (
    <div className="card stack nearby">
      <div className="row-between">
        <h3 className="with-icon"><FuelIcon width={20} height={20} /> Fuel stations near you</h3>
        <button type="button" className="icon-btn" onClick={refresh} disabled={!me} aria-label="Refresh stations">
          <RefreshIcon width={18} height={18} />
        </button>
      </div>

      <div className="search-box">
        <SearchIcon width={18} height={18} />
        <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search by name, e.g. Shell, Total, Vivo" aria-label="Search nearby fuel stations" />
      </div>

      <div className="chips">
        {RADII.map((r) => (
          <button type="button" key={r} className={`chip ${radius === r ? 'active' : ''}`} onClick={() => setRadius(r)}>
            Within {r / 1000} km
          </button>
        ))}
      </div>

      {!me && <p className="muted small">Waiting for your GPS position to find stations around you…</p>}
      {me && stations === null && <p className="muted small">Looking for fuel stations…</p>}
      {failed && <div className="alert error">Could not load stations right now. Check your connection and tap refresh.</div>}
      {me && stations && !failed && shown.length === 0 && (
        <p className="muted small">{filter ? 'No station matches that search.' : `No fuel stations found within ${radius / 1000} km. Try a wider range.`}</p>
      )}

      <div className="thread-list">
        {shown.map((s) => (
          <div key={s.id} className="thread-item station-item">
            <span className="station-icon"><FuelIcon width={20} height={20} /></span>
            <div className="thread-main">
              <strong>{s.name}</strong>
              <span>{[s.address, s.hours && 'Hours: ' + s.hours].filter(Boolean).join(' · ') || 'Fuel station'}</span>
            </div>
            <div className="thread-meta">
              <b>{formatDistance(s.distance)}</b>
              {onSelect ? (
                <button type="button" className="btn small primary" onClick={() => onSelect(s)}>
                  <NavigateIcon width={14} height={14} /> Directions
                </button>
              ) : (
                <a className="btn small primary" href={googleMapsDirections(s, me)} target="_blank" rel="noreferrer">
                  <NavigateIcon width={14} height={14} /> Directions
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
