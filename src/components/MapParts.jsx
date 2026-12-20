import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'

export const DEFAULT_CENTER = { lat: 0.3476, lng: 32.5825 } // Kampala

const svg = (inner, ink) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`
const PIN_FUEL = '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>'
const PIN_BIKE = '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>'
const PIN_USER = '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'

function pinHtml(color, inner, ink = '#fff') {
  return `<div class="map-pin" style="--pin:${color}"><span>${svg(inner, ink)}</span></div>`
}

const PIN_OPTS = { className: 'pin-wrap', iconSize: [36, 46], iconAnchor: [18, 44], popupAnchor: [0, -40] }

export const icons = {
  destination: L.divIcon({ ...PIN_OPTS, html: pinHtml('#ff5a00', PIN_FUEL) }),
  station: L.divIcon({ ...PIN_OPTS, html: pinHtml('#e9b548', PIN_FUEL, '#1b1d2a') }),
  agent: L.divIcon({ ...PIN_OPTS, html: pinHtml('#1d4ed8', PIN_BIKE) }),
  friend: L.divIcon({ ...PIN_OPTS, html: pinHtml('#ec4899', PIN_USER) }),
  me: L.divIcon({ className: 'pin-wrap', html: '<div class="me-dot"><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
}

export function BaseMap({ center = DEFAULT_CENTER, zoom = 15, height = 320, children, className = '' }) {
  return (
    <div className={`map-box ${className}`} style={{ height }}>
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} style={{ height: '100%', width: '100%' }} zoomControl>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        {children}
      </MapContainer>
    </div>
  )
}

/** A point marker with an accuracy circle. */
export function PointMarker({ point, icon, label, showAccuracy = true }) {
  if (!point) return null
  return (
    <>
      {showAccuracy && point.accuracy > 0 && (
        <Circle
          center={[point.lat, point.lng]}
          radius={point.accuracy}
          pathOptions={{ color: '#2563eb', weight: 1, fillColor: '#3b82f6', fillOpacity: 0.12 }}
        />
      )}
      <Marker position={[point.lat, point.lng]} icon={icon}>
        {label && <Popup>{label}</Popup>}
      </Marker>
    </>
  )
}

export function RouteLine({ coords }) {
  if (!coords || coords.length < 2) return null
  return (
    <>
      <Polyline positions={coords} pathOptions={{ color: '#ffffff', weight: 9, opacity: 0.9 }} />
      <Polyline positions={coords} pathOptions={{ color: '#ff5a00', weight: 5, opacity: 0.95 }} />
    </>
  )
}

/**
 * Fit the map to the given points. Re-fits when `fitKey` changes (e.g. when a
 * second point appears), but not on every GPS update so the user can pan freely.
 */
export function FitPoints({ points, fitKey }) {
  const map = useMap()
  const lastKey = useRef(null)
  useEffect(() => {
    const valid = points.filter(Boolean)
    if (valid.length === 0 || lastKey.current === fitKey) return
    lastKey.current = fitKey
    if (valid.length === 1) {
      map.setView([valid[0].lat, valid[0].lng], Math.max(map.getZoom(), 16))
    } else {
      map.fitBounds(L.latLngBounds(valid.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 17 })
    }
  }, [map, points, fitKey])
  return null
}

/** Imperatively fly to a point whenever `trigger` changes. */
export function FlyTo({ point, trigger, zoom = 17 }) {
  const map = useMap()
  useEffect(() => {
    if (point && trigger) map.flyTo([point.lat, point.lng], zoom, { duration: 0.8 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger])
  return null
}

/** Leaflet needs a size refresh when its container is shown/resized. */
export function InvalidateSize() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200)
    return () => clearTimeout(t)
  }, [map])
  return null
}

export function ClickToPlace({ onPlace }) {
  useMapEvents({
    click(e) {
      onPlace({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

export function DraggableMarker({ point, onMove, icon = icons.destination }) {
  if (!point) return null
  return (
    <Marker
      position={[point.lat, point.lng]}
      icon={icon}
      draggable
      eventHandlers={{
        dragend: (e) => {
          const ll = e.target.getLatLng()
          onMove({ lat: ll.lat, lng: ll.lng })
        },
      }}
    />
  )
}
