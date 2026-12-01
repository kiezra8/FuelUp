import { useEffect, useRef, useState } from 'react'

/** Great-circle distance in metres. */
export function distanceMeters(a, b) {
  if (!a || !b) return null
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistance(m) {
  if (m == null || Number.isNaN(m)) return '—'
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`
}

export function formatDuration(sec) {
  if (sec == null) return '—'
  const m = Math.max(1, Math.round(sec / 60))
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

export function googleMapsDirections(dest, origin) {
  const d = `${dest.lat},${dest.lng}`
  const o = origin ? `&origin=${origin.lat},${origin.lng}` : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${d}${o}&travelmode=driving`
}

export function geoErrorText(err) {
  if (!err) return ''
  if (!window.isSecureContext) return 'GPS needs a secure connection (https:// or localhost).'
  switch (err.code) {
    case 1: return 'Location permission was denied. Allow location for this site in your browser settings.'
    case 2: return 'Your position is unavailable. Turn on GPS / Location services and try again.'
    case 3: return 'Getting your GPS position timed out. Move to an open area and try again.'
    default: return err.message || 'Could not read your location.'
  }
}

/**
 * Live, high-accuracy GPS position.
 * - Uses the device GPS (enableHighAccuracy) with no cached positions.
 * - Ignores a reading that is much less accurate than a recent one, so the
 *   marker does not jump around when the phone briefly falls back to Wi-Fi/cell.
 */
export function useGeolocation(enabled = true) {
  const [position, setPosition] = useState(null)
  const [error, setError] = useState(null)
  const lastRef = useRef(null)

  useEffect(() => {
    if (!enabled) return undefined
    if (!('geolocation' in navigator)) {
      setError({ code: 0, message: 'This device does not support GPS location.' })
      return undefined
    }
    const onPos = (p) => {
      const next = {
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy,
        heading: Number.isFinite(p.coords.heading) ? p.coords.heading : null,
        speed: Number.isFinite(p.coords.speed) ? p.coords.speed : null,
        timestamp: p.timestamp || Date.now(),
      }
      const last = lastRef.current
      if (last) {
        const age = next.timestamp - last.timestamp
        // Reject a much worse fix if we had a good one in the last 15 seconds.
        if (age < 15000 && next.accuracy > last.accuracy * 3 && next.accuracy > 50) return
      }
      lastRef.current = next
      setPosition(next)
      setError(null)
    }
    const onErr = (e) => setError(e)
    const opts = { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
    // A quick first fix, then continuous updates.
    navigator.geolocation.getCurrentPosition(onPos, onErr, opts)
    const id = navigator.geolocation.watchPosition(onPos, onErr, opts)
    return () => navigator.geolocation.clearWatch(id)
  }, [enabled])

  return { position, error, errorText: geoErrorText(error) }
}

/** Driving route from the free OSRM service. Returns { coords: [[lat,lng]...], distance, duration } or null. */
export async function fetchRoute(from, to, signal) {
  if (!from || !to) return null
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    const data = await res.json()
    const r = data.routes?.[0]
    if (!r) return null
    return {
      coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distance: r.distance,
      duration: r.duration,
    }
  } catch {
    return null
  }
}

/** Search places by name (OpenStreetMap Nominatim), biased towards the user's position. */
export async function searchPlaces(query, near) {
  const q = query.trim()
  if (!q) return []
  try {
    let url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(q)}`
    if (near) {
      const d = 0.5 // ~50 km box around the user, preferred but not strict
      url += `&viewbox=${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`
    }
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return []
    const data = await res.json()
    return data.map((p) => ({ name: p.display_name, lat: Number(p.lat), lng: Number(p.lon) }))
  } catch {
    return []
  }
}

/** Human-readable address for a coordinate (OpenStreetMap Nominatim). */
export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return ''
    const data = await res.json()
    return data.display_name || ''
  } catch {
    return ''
  }
}
