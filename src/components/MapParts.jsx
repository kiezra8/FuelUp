import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'

export const DEFAULT_CENTER = { lat: 0.3476, lng: 32.5825 } // Kampala

function pinHtml(color, emoji) {
  return `<div class="map-pin" style="--pin:${color}"><span>${emoji}</span></div>`
}

export const icons = {
  destination: L.divIcon({ className: 'pin-wrap', html: pinHtml('#ff5a00', '⛽'), iconSize: [36, 46], iconAnchor: [18, 44], popupAnchor: [0, -40] }),
  agent: L.divIcon({ className: 'pin-wrap', html: pinHtml('#1d4ed8', '🏍️'), iconSize: [36, 46], iconAnchor: [18, 44], popupAnchor: [0, -40] }),
  friend: L.divIcon({ className: 'pin-wrap', html: pinHtml('#ec4899', '🙂'), iconSize: [36, 46], iconAnchor: [18, 44], popupAnchor: [0, -40] }),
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
