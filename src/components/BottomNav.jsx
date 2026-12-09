import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import InstallButton from './InstallButton'
import { ChatIcon, HomeIcon, OrdersIcon, TrackIcon, UserIcon } from './Icons'

export default function BottomNav() {
  const { user } = useAuth()
  const { unread, newOrders } = useRealtime()

  const items = [
    { to: '/', label: 'Home', icon: HomeIcon, end: true },
    { to: '/orders', label: 'Orders', icon: OrdersIcon, badge: newOrders },
    { to: '/tracking', label: 'Tracking', icon: TrackIcon },
    { to: '/chat', label: 'Chat', icon: ChatIcon, badge: unread },
    { to: user ? '/account' : '/signin', label: user ? 'Account' : 'Sign in', icon: UserIcon },
  ]

  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" className="nav-brand" aria-label="Fuel Up home">
        <img src="/logo.png" alt="" width="34" height="34" />
        <span>Fuel Up</span>
      </NavLink>
      <InstallButton className="nav-install" />
      {items.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink key={label} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">
            <Icon />
            {badge > 0 && <span className="nav-badge">{badge > 99 ? '99+' : badge}</span>}
          </span>
          <span className="nav-label">{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
