import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { ACTIVE_STATUSES, CLOSED_STATUSES, CATEGORY_LABEL, PAYMENT_LABEL, dateTime, money, timeAgo } from '../lib/format'
import { BaseMap, FitPoints, InvalidateSize, PointMarker, icons } from '../components/MapParts'
import { StatusPill } from '../components/OrderCard'
import AdminInbox from '../components/AdminInbox'
import SiteImagesAdmin from '../components/SiteImagesAdmin'
import { Loader } from '../components/RequireAuth'
import { useRealtime } from '../context/RealtimeContext'

const TABS = [
  { id: 'orders', label: 'Orders' },
  { id: 'agents', label: 'Fuel Agents' },
  { id: 'applications', label: 'Applications' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'prices', label: 'Prices' },
  { id: 'images', label: 'Images' },
]

const ORDER_SELECT =
  '*, customer:profiles!orders_customer_id_fkey(id,full_name,phone,email), agent:profiles!orders_agent_id_fkey(id,full_name,phone)'

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'orders'
  const { unread } = useRealtime()
  const [prefill, setPrefill] = useState(null)

  const setTab = (id) => setParams({ tab: id })

  return (
    <div className="page admin">
      <h1 className="page-title">Admin Dashboard</h1>
      <div className="tabs scroll">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'inbox' && unread > 0 && <span className="count">{unread}</span>}
          </button>
        ))}
      </div>
      {tab === 'orders' && <OrdersAdmin />}
      {tab === 'agents' && <AgentsAdmin prefill={prefill} clearPrefill={() => setPrefill(null)} />}
      {tab === 'applications' && (
        <ApplicationsAdmin
          onCreate={(app) => {
            setPrefill(app)
            setTab('agents')
          }}
        />
      )}
      {tab === 'inbox' && <AdminInbox />}
      {tab === 'prices' && <PricesAdmin />}
      {tab === 'images' && <SiteImagesAdmin />}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* ORDERS                                                              */
/* ------------------------------------------------------------------ */
// Used by the dashboard (own filter chips) and by the Orders page, which passes `view`:
// 'pending' (new, waiting for an agent) · 'in_progress' (assigned / on the way / arrived) · 'closed' (delivered / cancelled).
export function OrdersAdmin({ view }) {
  const [orders, setOrders] = useState(null)
  const [agents, setAgents] = useState([])
  const [chipFilter, setFilter] = useState('active')
  const filter = view || chipFilter
  const [error, setError] = useState('')
  const [choice, setChoice] = useState({})
  const [showMap, setShowMap] = useState(true)

  const load = useCallback(async () => {
    let q = supabase.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false }).limit(300)
    if (filter === 'active') q = q.in('status', ACTIVE_STATUSES)
    else if (filter === 'in_progress') q = q.in('status', ACTIVE_STATUSES.filter((st) => st !== 'pending'))
    else if (filter === 'closed') q = q.in('status', CLOSED_STATUSES)
    else if (filter !== 'all') q = q.eq('status', filter)
    const { data, error: e } = await q
    if (e) setError(errText(e))
    else setError('')
    setOrders(data || [])
  }, [filter])

  const loadAgents = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('id,full_name,email,phone').eq('role', 'agent').order('full_name')
    setAgents(data || [])
  }, [])

  useEffect(() => {
    load()
    loadAgents()
    const ch = supabase
      .channel(`admin-orders-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (p) => {
        if (p.eventType === 'UPDATE' && p.old?.status === p.new?.status && p.old?.agent_id === p.new?.agent_id) {
          // Location ping → merge in place.
          setOrders((prev) => (prev || []).map((o) => (o.id === p.new.id ? { ...o, ...p.new } : o)))
        } else {
          load()
        }
      })
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [load, loadAgents])

  const [stats, setStats] = useState(null)
  const statusKey = (orders || []).map((o) => `${o.id}:${o.status}`).join(',')
  useEffect(() => {
    const since = new Date()
    since.setHours(0, 0, 0, 0)
    Promise.all([
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['assigned', 'en_route', 'arrived']),
      supabase.from('orders').select('total').eq('status', 'delivered').gte('delivered_at', since.toISOString()),
    ]).then(([p, a, d]) => {
      setStats({
        pending: p.count || 0,
        active: a.count || 0,
        deliveredToday: d.data?.length || 0,
        revenueToday: (d.data || []).reduce((s, o) => s + Number(o.total), 0),
      })
    })
  }, [statusKey])

  const assign = async (order) => {
    const agentId = choice[order.id] || order.agent_id
    if (!agentId) return window.alert('Choose a Fuel Agent first.')
    const { error: e } = await supabase.from('orders').update({ agent_id: agentId, status: 'assigned' }).eq('id', order.id)
    if (e) window.alert(errText(e))
    load()
  }
  const setStatus = async (order, status) => {
    if (status === 'cancelled' && !window.confirm(`Cancel order #${order.order_no}?`)) return
    const { error: e } = await supabase.from('orders').update({ status }).eq('id', order.id)
    if (e) window.alert(errText(e))
    load()
  }

  const mapPoints = useMemo(() => {
    const pts = []
    ;(orders || []).forEach((o) => {
      if (!ACTIVE_STATUSES.includes(o.status)) return
      pts.push({ kind: 'dest', o, lat: o.lat, lng: o.lng })
      if (o.agent_lat != null) pts.push({ kind: 'agent', o, lat: o.agent_lat, lng: o.agent_lng, accuracy: o.agent_accuracy })
    })
    return pts
  }, [orders])

  return (
    <div className="stack">
      {stats && (
        <div className="stats">
          <div className="stat"><span>Waiting</span><strong>{stats.pending}</strong></div>
          <div className="stat"><span>On delivery</span><strong>{stats.active}</strong></div>
          <div className="stat"><span>Delivered today</span><strong>{stats.deliveredToday}</strong></div>
          <div className="stat"><span>Revenue today</span><strong>{money(stats.revenueToday)}</strong></div>
        </div>
      )}

      <div className="chips">
        {!view && [
          ['active', 'Active'],
          ['pending', 'Unassigned'],
          ['delivered', 'Delivered'],
          ['cancelled', 'Cancelled'],
          ['all', 'All'],
        ].map(([id, label]) => (
          <button key={id} className={`chip ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>{label}</button>
        ))}
        <button className="chip" onClick={() => setShowMap((s) => !s)}>{showMap ? '🗺️ Hide map' : '🗺️ Show map'}</button>
      </div>

      {showMap && mapPoints.length > 0 && (
        <BaseMap center={mapPoints[0]} zoom={13} height={280}>
          <InvalidateSize />
          <FitPoints points={mapPoints} fitKey={`${filter}-${mapPoints.length}`} />
          {mapPoints.map((p) => (
            <PointMarker
              key={`${p.kind}-${p.o.id}`}
              point={p}
              icon={p.kind === 'agent' ? icons.agent : icons.destination}
              showAccuracy={false}
              label={p.kind === 'agent' ? `${p.o.agent?.full_name || 'Agent'} → #${p.o.order_no}` : `#${p.o.order_no} · ${p.o.customer?.full_name || ''}`}
            />
          ))}
        </BaseMap>
      )}

      {error && <div className="alert error">{error}</div>}
      {orders === null && <Loader />}
      {orders?.length === 0 && <p className="muted center pad">No orders here.</p>}

      {orders?.map((o) => (
        <div key={o.id} className="card admin-order">
          <div className="row-between">
            <strong>#{o.order_no} · {money(o.total)}</strong>
            <StatusPill status={o.status} />
          </div>
          <div className="small">
            <div>👤 {o.customer?.full_name || o.customer?.email} · <a href={`tel:${o.contact_phone}`}>{o.contact_phone}</a></div>
            <div>{CATEGORY_LABEL[o.category]}{o.vehicle_info ? ` · ${o.vehicle_info}` : ''}</div>
            <div>⛽ {Number(o.quantity)} {o.fuel_type === 'gas' ? 'kg' : 'L'} {o.fuel_type} · {PAYMENT_LABEL[o.payment_method]}</div>
            {o.address && <div>📍 {o.address}</div>}
            {o.notes && <div>📝 {o.notes}</div>}
            <div className="muted">{dateTime(o.created_at)}{o.agent ? ` · 🏍️ ${o.agent.full_name}` : ''}{o.agent_updated_at && ACTIVE_STATUSES.includes(o.status) ? ` · GPS ${timeAgo(o.agent_updated_at)}` : ''}</div>
          </div>

          {ACTIVE_STATUSES.includes(o.status) && (
            <div className="assign-row">
              <select value={choice[o.id] ?? o.agent_id ?? ''} onChange={(e) => setChoice((c) => ({ ...c, [o.id]: e.target.value }))}>
                <option value="">Choose Fuel Agent…</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>{a.full_name || a.email}</option>
                ))}
              </select>
              <button className="btn small primary" onClick={() => assign(o)}>
                {o.agent_id ? 'Reassign' : 'Assign'}
              </button>
            </div>
          )}

          <div className="btn-row tight">
            <Link className="btn small" to={`/tracking/${o.id}`}>Track</Link>
            <Link className="btn small" to={`/admin?tab=inbox&thread=${o.customer_id}`}>Message</Link>
            {ACTIVE_STATUSES.includes(o.status) && o.agent_id && (
              <button className="btn small" onClick={() => setStatus(o, 'delivered')}>Mark delivered</button>
            )}
            {ACTIVE_STATUSES.includes(o.status) && (
              <button className="btn small ghost danger" onClick={() => setStatus(o, 'cancelled')}>Cancel</button>
            )}
          </div>
        </div>
      ))}
      {agents.length === 0 && orders?.length > 0 && (
        <div className="alert">No Fuel Agents yet — create one in the “Fuel Agents” tab to assign orders.</div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* AGENTS                                                              */
/* ------------------------------------------------------------------ */
function randomPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const arr = new Uint32Array(10)
  crypto.getRandomValues(arr)
  return Array.from(arr, (n) => chars[n % chars.length]).join('')
}

function AgentsAdmin({ prefill, clearPrefill }) {
  const [agents, setAgents] = useState(null)
  const [active, setActive] = useState({})
  const [form, setForm] = useState({ email: '', password: randomPassword(), full_name: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)

  useEffect(() => {
    if (prefill) {
      setForm({ email: prefill.email, password: randomPassword(), full_name: prefill.full_name, phone: prefill.phone })
      clearPrefill()
    }
  }, [prefill, clearPrefill])

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('profiles').select('*').eq('role', 'agent').order('created_at', { ascending: false })
    if (e) setError(errText(e))
    setAgents(data || [])
    const { data: os } = await supabase.from('orders').select('agent_id').in('status', ['assigned', 'en_route', 'arrived'])
    const counts = {}
    ;(os || []).forEach((o) => (counts[o.agent_id] = (counts[o.agent_id] || 0) + 1))
    setActive(counts)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const create = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setCreated(null)
    const { error: err } = await supabase.rpc('admin_create_agent', {
      p_email: form.email.trim(),
      p_password: form.password,
      p_full_name: form.full_name.trim(),
      p_phone: form.phone.trim(),
    })
    setBusy(false)
    if (err) return setError(errText(err))
    setCreated({ email: form.email.trim().toLowerCase(), password: form.password, name: form.full_name.trim() })
    setForm({ email: '', password: randomPassword(), full_name: '', phone: '' })
    load()
  }

  const resetPassword = async (agent) => {
    const pw = window.prompt(`New password for ${agent.email} (min 6 characters):`, randomPassword())
    if (!pw) return
    const { error: err } = await supabase.rpc('admin_set_password', { p_user: agent.id, p_password: pw })
    if (err) return window.alert(errText(err))
    setCreated({ email: agent.email, password: pw, name: agent.full_name })
  }

  const revoke = async (agent) => {
    if (!window.confirm(`Remove ${agent.full_name || agent.email} as a Fuel Agent? Their active orders go back to “waiting”.`)) return
    const { error: err } = await supabase.rpc('admin_revoke_agent', { p_user: agent.id })
    if (err) return window.alert(errText(err))
    load()
  }

  const credentialsText = created
    ? `Hello ${created.name || ''},\n\nYour Fuel Up Fuel Agent account is ready.\n\nApp: ${window.location.origin}\nE-mail: ${created.email}\nPassword: ${created.password}\n\nSign in, then open the Fuel Agent Dashboard. Please change your password in Account.`
    : ''

  return (
    <div className="stack">
      <form className="card stack" onSubmit={create}>
        <h3>Create Fuel Agent login</h3>
        <p className="muted small">Enter the agent’s e-mail and set a password. They sign in with these in the app.</p>
        <label className="field"><span>Full name</span><input value={form.full_name} onChange={set('full_name')} required /></label>
        <label className="field"><span>E-mail</span><input type="email" value={form.email} onChange={set('email')} required /></label>
        <label className="field"><span>Phone</span><input type="tel" value={form.phone} onChange={set('phone')} /></label>
        <label className="field">
          <span>Password</span>
          <div className="qty">
            <input value={form.password} onChange={set('password')} minLength={6} required />
            <button type="button" onClick={() => setForm((f) => ({ ...f, password: randomPassword() }))} title="Generate">🎲</button>
          </div>
        </label>
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create login'}</button>
      </form>

      {created && (
        <div className="card credentials">
          <h3>✅ Login ready — send it to the agent</h3>
          <pre>{`E-mail:   ${created.email}\nPassword: ${created.password}`}</pre>
          <div className="btn-row tight">
            <button className="btn small" onClick={() => navigator.clipboard?.writeText(credentialsText)}>Copy</button>
            <a className="btn small" href={`mailto:${created.email}?subject=${encodeURIComponent('Your Fuel Up Fuel Agent login')}&body=${encodeURIComponent(credentialsText)}`}>E-mail it</a>
            <a className="btn small" href={`https://wa.me/?text=${encodeURIComponent(credentialsText)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <button className="btn small ghost" onClick={() => setCreated(null)}>Done</button>
          </div>
        </div>
      )}

      <h3>Fuel Agents ({agents?.length ?? 0})</h3>
      {agents === null && <Loader />}
      {agents?.length === 0 && <p className="muted">No agents yet.</p>}
      {agents?.map((a) => (
        <div key={a.id} className="card">
          <div className="row-between">
            <strong>{a.full_name || a.email}</strong>
            <span className="pill">{active[a.id] || 0} active</span>
          </div>
          <div className="small muted">{a.email}{a.phone ? ` · ${a.phone}` : ''}</div>
          <div className="btn-row tight">
            {a.phone && <a className="btn small" href={`tel:${a.phone}`}>Call</a>}
            <Link className="btn small" to={`/admin?tab=inbox&thread=${a.id}`}>Message</Link>
            <button className="btn small" onClick={() => resetPassword(a)}>Reset password</button>
            <button className="btn small ghost danger" onClick={() => revoke(a)}>Remove</button>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* APPLICATIONS                                                        */
/* ------------------------------------------------------------------ */
function ApplicationsAdmin({ onCreate }) {
  const [apps, setApps] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from('agent_applications').select('*').order('created_at', { ascending: false })
    if (e) setError(errText(e))
    setApps(data || [])
  }, [])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`admin-apps-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_applications' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [load])

  const setStatus = async (id, status) => {
    const { error: e } = await supabase.from('agent_applications').update({ status }).eq('id', id)
    if (e) window.alert(errText(e))
    load()
  }
  const remove = async (id) => {
    if (!window.confirm('Delete this application?')) return
    await supabase.from('agent_applications').delete().eq('id', id)
    load()
  }

  if (apps === null) return <Loader />
  return (
    <div className="stack">
      {error && <div className="alert error">{error}</div>}
      {apps.length === 0 && <p className="muted center pad">No applications yet. People apply at “Become a Fuel Agent”.</p>}
      {apps.map((a) => (
        <div key={a.id} className="card">
          <div className="row-between">
            <strong>{a.full_name}</strong>
            <span className={`pill app-${a.status}`}>{a.status}</span>
          </div>
          <div className="small">
            <div>✉️ {a.email}</div>
            <div>📞 <a href={`tel:${a.phone}`}>{a.phone}</a></div>
            {a.vehicle && <div>🏍️ {a.vehicle}</div>}
            {a.message && <div>📝 {a.message}</div>}
            <div className="muted">{dateTime(a.created_at)}</div>
          </div>
          <div className="btn-row tight">
            {a.status !== 'approved' && <button className="btn small primary" onClick={() => onCreate(a)}>Create login</button>}
            {a.status === 'new' && <button className="btn small ghost" onClick={() => setStatus(a.id, 'rejected')}>Reject</button>}
            <button className="btn small ghost danger" onClick={() => remove(a.id)}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* PRICES                                                              */
/* ------------------------------------------------------------------ */
function PricesAdmin() {
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('fuel_prices').select('*').order('fuel_type').then(({ data, error: e }) => {
      if (e) setError(errText(e))
      setRows(data || [])
    })
  }, [])

  const update = (i, k, v) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [k]: v } : row)))

  const save = async () => {
    setMsg('')
    setError('')
    for (const r of rows) {
      const { error: e } = await supabase
        .from('fuel_prices')
        .update({ label: r.label, price: Number(r.price), delivery_fee: Number(r.delivery_fee), unit: r.unit, updated_at: new Date().toISOString() })
        .eq('fuel_type', r.fuel_type)
      if (e) return setError(errText(e))
    }
    setMsg('Prices saved. New orders use these prices.')
  }

  if (rows === null) return <Loader />
  return (
    <div className="card stack">
      <h3>Fuel prices</h3>
      {rows.map((r, i) => (
        <div key={r.fuel_type} className="price-row">
          <input value={r.label} onChange={(e) => update(i, 'label', e.target.value)} aria-label="Name" />
          <label><span>Price / {r.unit}</span><input type="number" min="0" value={r.price} onChange={(e) => update(i, 'price', e.target.value)} /></label>
          <label><span>Delivery fee</span><input type="number" min="0" value={r.delivery_fee} onChange={(e) => update(i, 'delivery_fee', e.target.value)} /></label>
        </div>
      ))}
      {error && <div className="alert error">{error}</div>}
      {msg && <div className="alert success">{msg}</div>}
      <button className="btn primary" onClick={save}>Save prices</button>
    </div>
  )
}
