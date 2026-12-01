import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function Loader({ text = 'Loading…' }) {
  return (
    <div className="loader">
      <div className="spinner" />
      <span>{text}</span>
    </div>
  )
}

/** Only render children for signed-in users (optionally with a specific role). */
export default function RequireAuth({ children, role }) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()

  if (loading || (user && !profile)) return <Loader />
  if (!user) {
    return <Navigate to={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  if (role && profile.role !== role) {
    return (
      <div className="page">
        <div className="card center">
          <h2>No access</h2>
          <p className="muted">This page is only for {role === 'admin' ? 'administrators' : 'Fuel Agents'}.</p>
        </div>
      </div>
    )
  }
  return children
}
