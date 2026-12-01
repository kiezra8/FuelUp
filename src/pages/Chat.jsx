import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ChatThread from '../components/ChatThread'
import AdminInbox from '../components/AdminInbox'
import { Loader } from '../components/RequireAuth'

export default function Chat() {
  const { user, profile, loading, isAdmin } = useAuth()

  if (loading || (user && !profile)) return <Loader />

  if (!user) {
    return (
      <div className="page chat-page-pink">
        <div className="card center">
          <div className="chat-avatar big">⛽</div>
          <h3>Chat with Fuel Up</h3>
          <p className="muted">Sign in to message our support team.</p>
          <Link className="btn primary" to="/signin?next=/chat">Sign in</Link>
        </div>
      </div>
    )
  }

  if (isAdmin) {
    return (
      <div className="page">
        <h1 className="page-title">Inbox</h1>
        <AdminInbox />
      </div>
    )
  }

  return (
    <div className="chat-page">
      <ChatThread
        threadId={user.id}
        title="Fuel Up Support"
        subtitle={profile.role === 'agent' ? 'Admin · Fuel Agent line' : 'Admin · usually replies in minutes'}
      />
    </div>
  )
}
