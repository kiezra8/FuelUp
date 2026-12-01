import { useEffect, useRef, useState } from 'react'
import SpinningGlobe from './SpinningGlobe'

// Looping spinning-Earth video (poster shows instantly while it loads)
const GLOBE_VIDEO = '/images/earth.mp4'
const GLOBE_POSTER = '/images/earth-cover.jpg'

/**
 * "4D" hero: the spinning-Earth video fills the whole card, sitting in a
 * 3D scene with depth layers that tilt with the mouse or the phone's motion.
 */
export default function HeroCarousel() {
  const [imgFailed, setImgFailed] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const setTilt = (x, y) => {
      // x, y in -1..1
      el.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`)
    }
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      setTilt(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
    }
    const onLeave = () => setTilt(0, 0)
    const onOrient = (e) => {
      if (e.gamma == null || e.beta == null) return
      setTilt(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30)))
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    window.addEventListener('deviceorientation', onOrient)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('deviceorientation', onOrient)
    }
  }, [])

  return (
    <section className="hero" ref={ref}>
      <div className="hero-scene">
        {imgFailed ? (
          <div className="hero-fallback">
            <SpinningGlobe size={240} />
          </div>
        ) : (
          <video
            className="hero-bg"
            src={GLOBE_VIDEO}
            poster={GLOBE_POSTER}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-label="Spinning glowing Earth"
            onError={() => setImgFailed(true)}
          />
        )}
        <div className="hero-shade" />
        <div className="hero-sparks" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <b key={i} style={{ '--i': i, left: `${10 + i * 6}%`, top: `${15 + ((i * 37) % 60)}%` }} />
          ))}
        </div>
        <div className="hero-pin" aria-hidden="true">📍</div>
        <h2 className="hero-words">
          Order<span>·</span>Track<span>·</span>Refuel
        </h2>
      </div>
    </section>
  )
}
