import { useState } from 'react'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function BecomeAgent() {
  const { profile } = useAuth()
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    vehicle: '',
    message: '',
  })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error: err } = await supabase.from('agent_applications').insert({
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      vehicle: form.vehicle.trim() || null,
      message: form.message.trim() || null,
    })
    setBusy(false)
    if (err) return setError(errText(err))
    setDone(true)
  }

  return (
    <div className="page">
      <h1 className="page-title">Become a Fuel Agent</h1>
      {done ? (
        <div className="card center">
          <h3>✅ Application sent</h3>
          <p className="muted">
            The admin will review it and send you your Fuel Agent login (e-mail + password). Then sign in to see your
            delivery dashboard.
          </p>
        </div>
      ) : (
        <form className="card stack" onSubmit={submit}>
          <p className="muted small">Deliver fuel with Fuel Up. Send your details and the admin will create your login.</p>
          <label className="field"><span>Full name</span><input value={form.full_name} onChange={set('full_name')} required /></label>
          <label className="field"><span>E-mail (this will be your login)</span><input type="email" value={form.email} onChange={set('email')} required /></label>
          <label className="field"><span>Phone</span><input type="tel" value={form.phone} onChange={set('phone')} required /></label>
          <label className="field"><span>Vehicle (e.g. motorcycle with jerrycans, pickup)</span><input value={form.vehicle} onChange={set('vehicle')} /></label>
          <label className="field"><span>Anything else?</span><textarea rows={3} value={form.message} onChange={set('message')} /></label>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary block big" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
        </form>
      )}
    </div>
  )
}
