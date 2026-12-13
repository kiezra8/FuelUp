import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { initials } from '../lib/format'
import { notificationsSupported, playAlert, requestNotificationPermission, showSystemNotification } from '../lib/notify'

const ROLE_LABEL = { customer: 'Customer', agent: 'Fuel Agent', admin: 'Administrator' }

export default function Account() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [newPass, setNewPass] = useState('')
  const [deleting, setDeleting] = useState(false)

  const deleteAccount = async () => {
    const typed = window.prompt('This permanently deletes your Fuel Up account, orders and messages.\n\nType DELETE to confirm.')
    if (typed?.trim().toUpperCase() !== 'DELETE') return
    setDeleting(true)
    setErr('')
    const { error } = await supabase.rpc('delete_my_account')
    if (error) {
      setDeleting(false)
      return setErr(errText(error))
    }
    await signOut().catch(() => {})
    navigate('/', { replace: true })
    window.alert('Your Fuel Up account has been deleted.')
  }
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : 'unsupported')

  useEffect(() => {
    setFullName(profile?.full_name || '')
    setPhone(profile?.phone || '')
  }, [profile?.full_name, profile?.phone])

  const save = async (e) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim(), phone: phone.trim() }).eq('id', user.id)
    if (error) return setErr(errText(error))
    await refreshProfile()
    setMsg('Profile saved.')
  }

  const changePassword = async (e) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    if (newPass.length < 6) return setErr('Password must be at least 6 characters.')
    const { error } = await supabase.auth.updateUser({ password: newPass })
    if (error) return setErr(errText(error))
    setNewPass('')
    setMsg('Password changed.')
  }

  const enableNotifications = async () => {
    const p = await requestNotificationPermission()
    setPerm(p)
    playAlert('message')
    if (p === 'granted') showSystemNotification('Fuel Up notifications are on 🔔', 'You will hear a loud alert for new messages.', '/chat')
  }

  return (
    <div className="page">
      <h1 className="page-title">Account</h1>

      <div className="card profile-card">
        <div className="chat-avatar big">{initials(profile?.full_name, profile?.email)}</div>
        <div>
          <strong>{profile?.full_name || 'No name yet'}</strong>
          <span className="muted">{profile?.email}</span>
          <span className={`pill role-${profile?.role}`}>{ROLE_LABEL[profile?.role] || 'Customer'}</span>
        </div>
      </div>

      {profile?.role === 'admin' && <Link to="/admin" className="role-banner">🛠️ Admin Dashboard →</Link>}
      {profile?.role === 'agent' && <Link to="/agent" className="role-banner">🚚 Fuel Agent Dashboard →</Link>}

      <div className="card">
        <h3>Notifications</h3>
        <p className="muted small">
          {perm === 'granted'
            ? '✅ Notifications are on. You will hear a loud alert for new messages and order updates.'
            : perm === 'denied'
              ? '⚠️ Notifications are blocked. Allow them for this site in your browser settings.'
              : perm === 'unsupported'
                ? 'Your browser does not support system notifications — you will still hear the in-app alert.'
                : 'Turn on notifications so you never miss a message or delivery update.'}
        </p>
        <button className="btn" onClick={enableNotifications}>🔔 {perm === 'granted' ? 'Test alert sound' : 'Enable notifications'}</button>
      </div>

      <form className="card stack" onSubmit={save}>
        <h3>Profile</h3>
        <label className="field">
          <span>Full name</span>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
        <label className="field">
          <span>Phone</span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <button className="btn primary">Save</button>
      </form>

      <form className="card stack" onSubmit={changePassword}>
        <h3>{params.get('reset') ? 'Set a new password' : 'Change password'}</h3>
        <label className="field">
          <span>New password</span>
          <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} minLength={6} autoComplete="new-password" />
        </label>
        <button className="btn">Update password</button>
      </form>

      {msg && <div className="alert success">{msg}</div>}
      {err && <div className="alert error">{err}</div>}

      <div className="stack">
        <Link className="btn block" to="/orders?tab=previous">📦 My previous orders</Link>
        <Link className="btn block" to="/directions">🧭 Directions &amp; live location</Link>
        {profile?.role === 'customer' && <Link className="btn block" to="/become-agent">🚚 Become a Fuel Agent</Link>}
        <button
          className="btn block ghost danger"
          onClick={async () => {
            await signOut()
            navigate('/', { replace: true })
          }}
        >
          Sign out
        </button>
      </div>

      {profile?.role === 'customer' && (
        <div className="card danger-zone">
          <h3>Delete my account</h3>
          <p className="muted small">
            Permanently deletes your profile, orders, messages and shared locations. This cannot be undone.{' '}
            <Link to="/delete-account">What gets deleted</Link>
          </p>
          <button className="btn block ghost danger" onClick={deleteAccount} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>
      )}

      <p className="muted small center">
        <Link to="/privacy">Privacy Policy</Link> · <Link to="/delete-account">Delete account</Link>
      </p>
    </div>
  )
}
