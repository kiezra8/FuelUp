import { useState } from 'react'
import SpinningGlobe from './SpinningGlobe'

const GLOBE_IMG =
  'https://img.magnific.com/premium-photo/global-communication-network-connection-with-glowing-lines-earth-globe-01_1134661-62913.jpg?semt=ais_hybrid&w=740&q=80'

/** Fixed hero: one spinning globe image, one colour, three words. */
export default function HeroCarousel() {
  const [imgFailed, setImgFailed] = useState(false)

  return (
    <section className="hero">
      <div className="hero-globe">
        {imgFailed ? (
          <SpinningGlobe size={220} />
        ) : (
          <div className="globe-photo-wrap">
            <div className="globe-orbit" />
            <img
              className="globe-photo"
              src={GLOBE_IMG}
              alt="Earth connected by glowing GPS network lines"
              onError={() => setImgFailed(true)}
            />
            <div className="globe-satellite">📍</div>
          </div>
        )}
      </div>
      <h2 className="hero-words">
        Order<span>·</span>Track<span>·</span>Refuel
      </h2>
    </section>
  )
}
