import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import HeroCarousel from '../components/HeroCarousel'
import InstallButton from '../components/InstallButton'
import SafeImg from '../components/SafeImg'
import { useAuth } from '../context/AuthContext'
import { DEFAULT_IMAGES, useSiteImages } from '../lib/siteImages'

export default function Home() {
  const { profile, isAdmin, isAgent } = useAuth()
  const first = profile?.full_name?.split(' ')[0]
  const images = useSiteImages()
  // Only use the admin's directions picture once it has actually loaded (no blank/broken background).
  const [dirOk, setDirOk] = useState(null)
  const customDirections = images.directions !== DEFAULT_IMAGES.directions && dirOk === images.directions
  useEffect(() => {
    if (images.directions === DEFAULT_IMAGES.directions) return undefined
    let live = true
    const img = new Image()
    img.onload = () => live && setDirOk(images.directions)
    img.src = images.directions
    return () => {
      live = false
    }
  }, [images.directions])

  return (
    <div className="page home">
      <header className="top-bar">
        <div className="brand">
          <img src="/logo.png" alt="" width="34" height="34" />
          <span>Fuel Up</span>
        </div>
        <div className="top-bar-end">
          <InstallButton className="top-install" />
          {first && <span className="greeting">Hi, {first} 👋</span>}
        </div>
      </header>

      <HeroCarousel />

      {(isAdmin || isAgent) && (
        <Link to={isAdmin ? '/admin' : '/agent'} className="role-banner">
          {isAdmin ? '🛠️ Open Admin Dashboard' : '🚚 Open Fuel Agent Dashboard'} →
        </Link>
      )}

      <div className="action-grid">
        <Link to="/orders?tab=new" className="action-card">
          <SafeImg src={images.order} fallback={DEFAULT_IMAGES.order} alt="Fuel pump and delivery motorcycle" />
          <div className="action-card-text">
            <strong>Order</strong>
            <span>Get fuel delivered to you</span>
          </div>
        </Link>
        <Link to="/tracking" className="action-card">
          <SafeImg src={images.track} fallback={DEFAULT_IMAGES.track} alt="Map with a live delivery route" />
          <div className="action-card-text">
            <strong>Track delivery</strong>
            <span>See your agent live on the map</span>
          </div>
        </Link>
      </div>

      <Link to="/directions" className="direction-card">
        <div
          className="direction-card-img"
          role="img"
          aria-label="Directions and live location"
          style={customDirections ? { backgroundImage: `url("${images.directions}")`, backgroundPosition: 'center' } : undefined}
        />
        <div className="direction-card-row">
          <div className="direction-card-text">
            <strong>Directions &amp; Live Location</strong>
            <span>Find your way and share your live location.</span>
          </div>
          <span className="dc-go" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l19-9-9 19-2-8z" /></svg>
          </span>
        </div>
      </Link>
    </div>
  )
}
