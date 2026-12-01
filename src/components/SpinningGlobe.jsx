import { useEffect, useRef } from 'react'
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import land110 from 'world-atlas/land-110m.json'

const land = feature(land110, land110.objects.land)
const graticule = geoGraticule10()

// GPS pins on the globe [lng, lat]
const PINS = [
  [32.58, 0.35], // Kampala
  [36.82, -1.29], // Nairobi
  [3.38, 6.52], // Lagos
  [-0.13, 51.5], // London
  [-74.0, 40.7], // New York
  [77.2, 28.6], // Delhi
  [139.7, 35.7], // Tokyo
  [-46.6, -23.5], // São Paulo
  [151.2, -33.9], // Sydney
  [28.0, -26.2], // Johannesburg
]
// Satellite route lines connecting pins
const ROUTES = [
  [PINS[0], PINS[3]],
  [PINS[0], PINS[5]],
  [PINS[4], PINS[7]],
  [PINS[6], PINS[8]],
  [PINS[2], PINS[9]],
]

export default function SpinningGlobe({ size = 260 }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const r = size / 2 - 6
    const c = size / 2
    const projection = geoOrthographic().scale(r).translate([c, c]).clipAngle(90).precision(0.5)
    const path = geoPath(projection, ctx)

    let lambda = -20
    let raf = 0
    let last = performance.now()

    const draw = (now) => {
      const dt = Math.min(64, now - last)
      last = now
      lambda += dt * 0.012 // ~12°/s
      const rotate = [lambda, -12]
      projection.rotate(rotate)
      const center = [-rotate[0], -rotate[1]]
      const t = now / 1000

      ctx.clearRect(0, 0, size, size)

      // Ocean
      const ocean = ctx.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.1, c, c, r)
      ocean.addColorStop(0, '#5fb3ff')
      ocean.addColorStop(0.6, '#1f6fd1')
      ocean.addColorStop(1, '#0b2f6b')
      ctx.beginPath()
      path({ type: 'Sphere' })
      ctx.fillStyle = ocean
      ctx.fill()

      // Graticule
      ctx.beginPath()
      path(graticule)
      ctx.strokeStyle = 'rgba(255,255,255,0.13)'
      ctx.lineWidth = 0.6
      ctx.stroke()

      // Land
      ctx.beginPath()
      path(land)
      const landFill = ctx.createLinearGradient(0, 0, size, size)
      landFill.addColorStop(0, '#7be495')
      landFill.addColorStop(1, '#2fa35a')
      ctx.fillStyle = landFill
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'
      ctx.lineWidth = 0.5
      ctx.stroke()

      // Route arcs (great circles), animated dashes
      ctx.save()
      ctx.setLineDash([4, 5])
      ctx.lineDashOffset = -t * 18
      ctx.strokeStyle = 'rgba(255, 200, 60, 0.95)'
      ctx.lineWidth = 1.6
      for (const [a, b] of ROUTES) {
        ctx.beginPath()
        path({ type: 'LineString', coordinates: [a, b] })
        ctx.stroke()
      }
      ctx.restore()

      // GPS pins with pulsing rings (only on the visible side)
      PINS.forEach((p, i) => {
        if (geoDistance(p, center) > Math.PI / 2 - 0.05) return
        const [x, y] = projection(p)
        const phase = (t * 0.9 + i * 0.37) % 1
        ctx.beginPath()
        ctx.arc(x, y, 3 + phase * 14, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255, 90, 0, ${1 - phase})`
        ctx.lineWidth = 2
        ctx.stroke()
        // Pin
        ctx.save()
        ctx.translate(x, y)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(-6, -8, -7, -12, -7, -15)
        ctx.arc(0, -15, 7, Math.PI, 0)
        ctx.bezierCurveTo(7, -12, 6, -8, 0, 0)
        ctx.fillStyle = '#ff4d00'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(0, -15, 2.6, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.restore()
      })

      // Atmosphere highlight
      const glow = ctx.createRadialGradient(c - r * 0.4, c - r * 0.45, 0, c, c, r)
      glow.addColorStop(0, 'rgba(255,255,255,0.35)')
      glow.addColorStop(0.45, 'rgba(255,255,255,0.05)')
      glow.addColorStop(1, 'rgba(0,0,0,0.25)')
      ctx.beginPath()
      path({ type: 'Sphere' })
      ctx.fillStyle = glow
      ctx.fill()

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [size])

  return (
    <div className="globe-wrap" style={{ width: size, height: size }}>
      <div className="globe-orbit" />
      <canvas ref={ref} style={{ width: size, height: size }} aria-label="Spinning globe with GPS pins" role="img" />
      <div className="globe-satellite">🛰️</div>
    </div>
  )
}
