import { useEffect, useRef, useState } from 'react'
import { DEFAULT_IMAGES, useSiteImages } from '../lib/siteImages'
import SafeImg from './SafeImg'

// Best crop for the built-in photos; uploaded photos are centred.
const FOCUS = { '/images/slide1.jpg': '40% 50%', '/images/slide2.jpg': '62% 45%' }

/** Clean image carousel. The admin chooses the photos (Admin → Images). Swipe or tap the dots too. */
export default function HeroCarousel() {
  const { carousel: slides } = useSiteImages()
  const [index, setIndex] = useState(0)
  const touchX = useRef(null)
  const count = slides.length
  const active = count ? index % count : 0

  useEffect(() => {
    if (count < 2) return undefined
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000)
    return () => clearInterval(t)
  }, [active, count])

  const go = (i) => setIndex((i + count) % count)

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null || count < 2) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1))
        touchX.current = null
      }}
    >
      <div className="hero-track" style={{ transform: `translateX(-${active * 100}%)` }}>
        {slides.map((src, i) => (
          <SafeImg
            key={`${src}-${i}`}
            className="hero-slide-img"
            src={src}
            fallback={DEFAULT_IMAGES.carousel[i % DEFAULT_IMAGES.carousel.length]}
            alt={`Fuel Up photo ${i + 1}`}
            style={{ objectPosition: FOCUS[src] || '50% 50%' }}
            aria-hidden={i !== active}
            draggable="false"
          />
        ))}
      </div>
      <h2 className="hero-words">Order. Track. <span>Refuel.</span></h2>
      {count > 1 && (
        <div className="hero-dots">
          {slides.map((src, i) => (
            <button key={`${src}-${i}`} className={i === active ? 'active' : ''} onClick={() => go(i)} aria-label={`Photo ${i + 1}`} />
          ))}
        </div>
      )}
    </section>
  )
}
