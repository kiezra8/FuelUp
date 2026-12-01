import { useEffect, useRef, useState } from 'react'
import SpinningGlobe from './SpinningGlobe'

const SLIDES = [
  {
    title: 'Fuel delivered, anywhere',
    text: 'Stuck on the road? We bring petrol and diesel straight to your GPS location.',
    bg: 'linear-gradient(135deg, #ff7a00 0%, #ff3d00 100%)',
  },
  {
    title: 'Track it live on the map',
    text: 'Watch your Fuel Agent move towards you in real time, metre by metre.',
    bg: 'linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)',
  },
  {
    title: 'Cars, boda bodas & homes',
    text: 'Car, motorcycle, generator or cooking gas — one tap and we are on the way.',
    bg: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
  },
]

export default function HeroCarousel() {
  const [index, setIndex] = useState(0)
  const touchX = useRef(null)

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 5000)
    return () => clearInterval(t)
  }, [index])

  const go = (i) => setIndex((i + SLIDES.length) % SLIDES.length)

  return (
    <section
      className="hero"
      style={{ background: SLIDES[index].bg }}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1))
        touchX.current = null
      }}
      aria-roledescription="carousel"
    >
      <div className="hero-globe">
        <SpinningGlobe size={220} />
      </div>
      <div className="hero-text">
        {SLIDES.map((s, i) => (
          <div key={s.title} className={`hero-slide ${i === index ? 'active' : ''}`} aria-hidden={i !== index}>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </div>
        ))}
      </div>
      <div className="hero-dots">
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            className={i === index ? 'active' : ''}
            onClick={() => go(i)}
            aria-label={`Slide ${i + 1}`}
          />
        ))}
      </div>
    </section>
  )
}
