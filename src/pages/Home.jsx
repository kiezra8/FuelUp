import { Link } from 'react-router-dom'
import HeroCarousel from '../components/HeroCarousel'
import { useAuth } from '../context/AuthContext'

export default function Home() {
  const { profile, isAdmin, isAgent } = useAuth()
  const first = profile?.full_name?.split(' ')[0]

  return (
    <div className="page home">
      <header className="top-bar">
        <div className="brand">
          <img src="/logo.svg" alt="" width="34" height="34" />
          <span>Fuel Up</span>
        </div>
        <span className="greeting">{first ? `Hi, ${first} 👋` : 'Fuel, delivered.'}</span>
      </header>

      <HeroCarousel />

      {(isAdmin || isAgent) && (
        <Link to={isAdmin ? '/admin' : '/agent'} className="role-banner">
          {isAdmin ? '🛠️ Open Admin Dashboard' : '🚚 Open Fuel Agent Dashboard'} →
        </Link>
      )}

      <div className="action-grid">
        <Link to="/orders?tab=new" className="action-card">
          <img src="/images/order.jpg" alt="Fuel pump and delivery motorcycle" />
          <div className="action-card-text">
            <strong>Order</strong>
            <span>Get fuel delivered to you</span>
          </div>
        </Link>
        <Link to="/tracking" className="action-card">
          <img src="/images/track.jpg" alt="Map with a live delivery route" />
          <div className="action-card-text">
            <strong>Track delivery</strong>
            <span>See your agent live on the map</span>
          </div>
        </Link>
      </div>

      <Link to="/directions" className="direction-card">
        <img src="/images/directions.svg" alt="" width="64" height="64" />
        <div>
          <strong>Directions &amp; Live Location</strong>
          <span>Free GPS tracking — share your location with someone you know and get directions to each other.</span>
        </div>
        <span className="chev">›</span>
      </Link>

      <section className="info-strip">
        <div><b>⛽</b><span>Petrol, diesel, kerosene &amp; gas</span></div>
        <div><b>📍</b><span>Accurate GPS drop-off</span></div>
        <div><b>💬</b><span>Chat with support 24/7</span></div>
      </section>
    </div>
  )
}
