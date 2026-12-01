import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { CATEGORY_LABEL, PAYMENT_LABEL, dateTime, money } from '../lib/format'
import { distanceMeters, fetchRoute, formatDistance, formatDuration, googleMapsDirections, useGeolocation } from '../lib/geo'
import { BaseMap, FitPoints, InvalidateSize, PointMarker, RouteLine, icons } from '../components/MapParts'
import { StatusPill } from '../components/OrderCard'
import { Loader } from '../components/RequireAuth'
import { NavigateIcon, PhoneIcon } from '../components/Icons'

const LIVE = ['assigned', 'en_route', 'arrived']
const NEXT = {
  assigned: { status: 'en_route', label: '🚀 Start trip' },
  en_route: { status: 'arrived', label: '📍 I have arrived' },
  arrived: { status: 'delivered', label: '✅ Fuel delivered' },
}

export default function AgentDashboard() {
  const { user, profile } = useAuth()
  const [orders, setOrders] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const load = useCallback(async () => {
    const sel = '*, customer:profiles!orders_customer_id_fkey(full_name,phone)'
    const [a, h] = await Promise.all([
      supabase.from('orders').select(sel).eq('agent_id', user.id).in('status', LIVE).order('created_at'),
      supabase.from('orders').select(sel).eq('agent_id', user.id).in('status', ['delivered', 'cancelled']).order('updated_at', { ascending: false }).limit(30),
    ])
    if (a.error) setError(errText(a.error))
    setOrders(a.data || [])
    setHistory(h.data || [])
  }, [user.id])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`agent-dash-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `agent_id=eq.${user.id}` }, (p) => {
        if (p.eventType === 'UPDATE' && p.old?.status === p.new?.status && p.old?.agent_id === p.new?.agent_id) return
        load()
      })
      .subscribe()
    const t = setInterval(load, 30000) // catches orders re-assigned away from this agent
    return () => {
      clearInterval(t)
      supabase.removeChannel(ch)
    }
  }, [load, user.id])

  const selected = orders?.find((o) => o.id === selectedId) || orders?.[0] || null

  const todayDelivered = history.filter((o) => o.status === 'delivered' && new Date(o.delivered_at).toDateString() === new Date().toDateString())

  return (
    <div className="page">
      <h1 className="page-title">Fuel Agent Dashboard</h1>
      <p className="muted small">Hi {profile?.full_name || 'agent'} — your GPS is shared with the customer automatically while you have an active delivery. Keep this app open while driving.</p>

      <div className="stats">
        <div className="stat"><span>Active</span><strong>{orders?.length ?? 0}</strong></div>
        <div className="stat"><span>Delivered today</span><strong>{todayDelivered.length}</strong></div>
        <div className="stat"><span>Collected today</span><strong>{money(todayDelivered.reduce((s, o) => s + Number(o.total), 0))}</strong></div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {orders === null && <Loader />}
      {orders?.length === 0 && (
        <div className="card center">
          <h3>No deliveries right now</h3>
          <p className="muted">You will hear a loud alert when the admin assigns you an order.</p>
          <Link to="/chat" className="btn">💬 Message admin</Link>
        </div>
      )}

      {orders?.length > 1 && (
        <div className="chips">
          {orders.map((o) => (
            <button key={o.id} className={`chip ${selected?.id === o.id ? 'active' : ''}`} onClick={() => setSelectedId(o.id)}>
              #{o.order_no}
            </button>
          ))}
        </div>
      )}

      {selected && <ActiveDelivery key={selected.id} order={selected} onChanged={load} />}

      {history.length > 0 && (
        <>
          <h3>Recent</h3>
          {history.map((o) => (
            <div key={o.id} className="card small">
              <div className="row-between"><strong>#{o.order_no} · {money(o.total)}</strong><StatusPill status={o.status} /></div>
              <div className="muted">{o.customer?.full_name} · {dateTime(o.updated_at)}</div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function ActiveDelivery({ order, onChanged }) {
  const { position, errorText } = useGeolocation(true)
  const [route, setRoute] = useState(null)
  const [busy, setBusy] = useState(false)
  const routeFrom = useRef(null)
  const dest = useMemo(() => ({ lat: order.lat, lng: order.lng }), [order.lat, order.lng])

  useEffect(() => {
    if (!position) return undefined
    if (routeFrom.current && distanceMeters(routeFrom.current, position) < 60) return undefined
    routeFrom.current = position
    const ctrl = new AbortController()
    let done = false
    fetchRoute(position, dest, ctrl.signal).then((r) => {
      done = true
      if (r) setRoute(r)
    })
    return () => {
      if (!done) {
        ctrl.abort()
        routeFrom.current = null
      }
    }
  }, [position, dest])

  const advance = async () => {
    const next = NEXT[order.status]
    if (!next) return
    if (next.status === 'delivered' && !window.confirm(`Confirm fuel delivered and ${money(order.total)} collected?`)) return
    setBusy(true)
    const update = { status: next.status }
    if (position) {
      Object.assign(update, {
        agent_lat: position.lat,
        agent_lng: position.lng,
        agent_accuracy: position.accuracy,
        agent_updated_at: new Date().toISOString(),
      })
    }
    const { error } = await supabase.from('orders').update(update).eq('id', order.id)
    setBusy(false)
    if (error) return window.alert(errText(error))
    onChanged()
  }

  const straight = position ? distanceMeters(position, dest) : null

  return (
    <div className="stack">
      <BaseMap center={dest} zoom={15} height={320}>
        <InvalidateSize />
        <FitPoints points={[dest, position]} fitKey={`${order.id}-${position ? 1 : 0}`} />
        <RouteLine coords={route?.coords || (position ? [[position.lat, position.lng], [dest.lat, dest.lng]] : null)} />
        <PointMarker point={dest} icon={icons.destination} label="Customer" showAccuracy={false} />
        {position && <PointMarker point={position} icon={icons.me} label="You" />}
      </BaseMap>
      {errorText && <div className="alert error">{errorText}</div>}

      <div className="eta-bar">
        <div><span className="muted small">Distance</span><strong>{formatDistance(route?.distance ?? straight)}</strong></div>
        <div><span className="muted small">ETA</span><strong>{formatDuration(route?.duration ?? (straight != null ? straight / 8 : null))}</strong></div>
        <div><span className="muted small">Your GPS</span><strong>{position ? `±${formatDistance(position.accuracy)}` : '…'}</strong></div>
      </div>

      <div className="card">
        <div className="row-between">
          <strong>Order #{order.order_no}</strong>
          <StatusPill status={order.status} />
        </div>
        <div className="small stack-tight">
          <div>👤 {order.customer?.full_name || 'Customer'}</div>
          <div>{CATEGORY_LABEL[order.category]}{order.vehicle_info ? ` · ${order.vehicle_info}` : ''}</div>
          <div>⛽ <b>{Number(order.quantity)} {order.fuel_type === 'gas' ? 'kg' : 'L'} {order.fuel_type}</b></div>
          <div>💵 Collect <b>{money(order.total)}</b> · {PAYMENT_LABEL[order.payment_method]}</div>
          {order.address && <div>📍 {order.address}</div>}
          {order.notes && <div>📝 {order.notes}</div>}
        </div>
        <div className="btn-row tight">
          <a className="btn small" href={`tel:${order.contact_phone}`}><PhoneIcon width={14} height={14} /> Call</a>
          <a className="btn small" href={googleMapsDirections(dest, position)} target="_blank" rel="noreferrer">
            <NavigateIcon width={14} height={14} /> Google Maps
          </a>
        </div>
      </div>

      {NEXT[order.status] && (
        <button className="btn primary block big" onClick={advance} disabled={busy}>
          {busy ? 'Updating…' : NEXT[order.status].label}
        </button>
      )}
    </div>
  )
}
