import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function SignIn() {
  const [params] = useSearchParams()
  const next = params.get('next') || '/'
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const [mode, setMode] = useState('signin') // signin | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  // Already signed in → go on (agents/admins straight to their dashboard when coming from the sign-in tab).
  useEffect(() => {
    if (!user || !profile) return
    if (next === '/' && profile.role === 'admin') navigate('/admin', { replace: true })
    else if (next === '/' && profile.role === 'agent') navigate('/agent', { replace: true })
    else navigate(next, { replace: true })
  }, [user, profile, next, navigate])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
      } else if (mode === 'signup') {
        if (password.length < 6) throw new Error('Password must be at least 6 characters.')
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim(), phone: phone.trim() },
            emailRedirectTo: window.location.origin,
          },
        })
        if (err) throw err
        if (!data.session) {
          setInfo('Account created! Check your e-mail and tap the confirmation link, then sign in here.')
          setMode('signin')
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/account?reset=1`,
        })
        if (err) throw err
        setInfo('If that e-mail has an account, a reset link is on its way.')
      }
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page auth-page">
      <div className="auth-logo">
        <img src="/logo.png" alt="" width="72" height="72" />
        <h1 className="signin-brand">Fuel Up</h1>
        <p className="muted">Fuel delivered to wherever you are.</p>
      </div>

      {mode !== 'reset' && (
        <div className="tabs">
          <button className={mode === 'signin' ? 'active' : ''} onClick={() => setMode('signin')}>Sign in</button>
          <button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button>
        </div>
      )}

      <form className="card stack" onSubmit={submit}>
        {mode === 'signup' && (
          <>
            <label className="field">
              <span>Full name</span>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
            </label>
            <label className="field">
              <span>Phone number</span>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="tel" />
            </label>
          </>
        )}
        <label className="field">
          <span>E-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        {mode !== 'reset' && (
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </label>
        )}
        {error && <div className="alert error">{error}</div>}
        {info && <div className="alert success">{info}</div>}
        <button className="btn primary block big" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
        </button>
        {mode === 'signin' && (
          <button type="button" className="link-btn" onClick={() => setMode('reset')}>Forgot password?</button>
        )}
        {mode === 'reset' && (
          <button type="button" className="link-btn" onClick={() => setMode('signin')}>Back to sign in</button>
        )}
      </form>

      <p className="muted center small">
        Fuel Agents sign in with the e-mail and password given by the admin.
        <br />
        Want to deliver fuel? <Link to="/become-agent">Apply to be a Fuel Agent</Link>
        <br />
        By continuing you agree to our <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </div>
  )
}
