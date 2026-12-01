import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ACTIVE_STATUSES, CATEGORY_LABEL, PAYMENT_LABEL, STATUS_LABEL, STATUS_STEPS, money, timeAgo } from '../lib/format'
import { distanceMeters, fetchRoute, formatDistance, formatDuration, googleMapsDirections } from '../lib/geo'
import { BaseMap, FitPoints, InvalidateSize, PointMarker, RouteLine, icons } from '../components/MapParts'
import OrderCard, { StatusPill } from '../components/OrderCard'
import { Loader } from '../components/RequireAuth'
import { NavigateIcon, PhoneIcon } from '../components/Icons'

export default function Tracking() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  if (loading) return <Loader />
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(id ? `/tracking/${id}` : '/tracking')}`} replace />
  return id ? <TrackOrder id={id} /> : <ActiveOrders />
}

function ActiveOrders() {
  const { user, isAdmin, isAgent } = useAuth()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let q = supabase.from('orders').select('*').in('status', ACTIVE_STATUSES).order('created_at', { ascending: false })
    if (isAgent) q = q.eq('agent_id', user.id)
    else if (!isAdmin) q = q.eq('customer_id', user.id)
    q.then(({ data, error: e }) => {
      if (e) setError(errText(e))
      setOrders(data || [])
    })
  }, [user.id, isAdmin, isAgent])

  if (orders === null) return <Loader />
  if (orders.length === 1 && !isAdmin) return <Navigate to={`/tracking/${orders[0].id}`} replace />

  return (
    <div className="page">
      <h1 className="page-title">Track delivery</h1>
      {error && <div className="alert error">{error}</div>}
      {orders.length === 0 ? (
        <div className="card center">
          <img src="/images/track.svg" alt="" className="empty-img" />
          <h3>No active deliveries</h3>
          <p className="muted">When you order fuel you can watch the agent come to you here, live.</p>
          <Link to="/orders?tab=new" className="btn primary">Order fuel</Link>
        </div>
      ) : (
        <div className="stack">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} to={`/tracking/${o.id}`} />
          ))}
        </div>
      )}
    </div>
  )
}

function TrackOrder({ id }) {
  const { user, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [agent, setAgent] = useState(null)
  const [error, setError] = useState('')
  const [route, setRoute] = useState(null)
  const routeOrigin = useRef(null)
  const [, tick] = useState(0)

  useEffect(() => {
    let active = true
    supabase.from('orders').select('*').eq('id', id).maybeSingle().then(({ data, error: e }) => {
      if (!active) return
      if (e) setError(errText(e))
      else if (!data) setError('Order not found.')
      setOrder(data)
    })
    const ch = supabase
      .channel(`track-${id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` }, (p) => {
        setOrder((prev) => ({ ...(prev || {}), ...p.new }))
      })
      .subscribe()
    const t = setInterval(() => tick((n) => n + 1), 15000) // refresh "updated x ago"
    return () => {
      active = false
      clearInterval(t)
      supabase.removeChannel(ch)
    }
  }, [id])

  const agentId = order?.agent_id
  useEffect(() => {
    if (!agentId) {
      setAgent(null)
      return
    }
    supabase.from('profiles').select('id,full_name,phone,email').eq('id', agentId).maybeSingle().then(({ data }) => setAgent(data))
  }, [agentId])

  const dest = order ? { lat: order.lat, lng: order.lng, accuracy: order.accuracy } : null
  const agentPos =
    order?.agent_lat != null && ['assigned', 'en_route', 'arrived'].includes(order.status)
      ? { lat: order.agent_lat, lng: order.agent_lng, accuracy: order.agent_accuracy }
      : null

  // Road route from agent to customer; refetch when the agent has moved > 60 m.
  useEffect(() => {
    if (!agentPos || !dest) {
      routeOrigin.current = null
      setRoute(null)
      return undefined
    }
    if (routeOrigin.current && distanceMeters(routeOrigin.current, agentPos) < 60) return undefined
    routeOrigin.current = agentPos
    const ctrl = new AbortController()
    let done = false
    fetchRoute(agentPos, dest, ctrl.signal).then((r) => {
      done = true
      if (r) setRoute(r)
    })
    return () => {
      if (!done) {
        ctrl.abort()
        routeOrigin.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentPos?.lat, agentPos?.lng, dest?.lat, dest?.lng])

  const straight = agentPos && dest ? distanceMeters(agentPos, dest) : null
  const fitKey = useMemo(() => `${id}-${agentPos ? 'agent' : 'noagent'}`, [id, agentPos])

  if (error) {
    return (
      <div className="page">
        <div className="alert error">{error}</div>
        <Link to="/tracking" className="btn">Back</Link>
      </div>
    )
  }
  if (!order) return <Loader />

  const stepIndex = STATUS_STEPS.indexOf(order.status)
  const cancelled = order.status === 'cancelled'
  const canCancel = order.customer_id === user.id && ['pending', 'assigned'].includes(order.status)

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return
    const { error: e } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id)
    if (e) window.alert(errText(e))
  }

  return (
    <div className="page track-page">
      <div className="row-between">
        <h1 className="page-title">Order #{order.order_no}</h1>
        <StatusPill status={order.status} />
      </div>

      <BaseMap center={dest} zoom={16} height={340}>
        <InvalidateSize />
        <FitPoints points={[dest, agentPos]} fitKey={fitKey} />
        <RouteLine coords={route?.coords || (agentPos ? [[agentPos.lat, agentPos.lng], [dest.lat, dest.lng]] : null)} />
        <PointMarker point={dest} icon={icons.destination} label="Delivery location" showAccuracy={false} />
        {agentPos && <PointMarker point={agentPos} icon={icons.agent} label={`Agent ${agent?.full_name || ''}`} />}
      </BaseMap>

      {agentPos && !cancelled && order.status !== 'delivered' && (
        <div className="eta-bar">
          <div>
            <span className="muted small">Distance</span>
            <strong>{formatDistance(route?.distance ?? straight)}</strong>
          </div>
          <div>
            <span className="muted small">ETA</span>
            <strong>{order.status === 'arrived' ? 'Arrived' : formatDuration(route?.duration ?? (straight != null ? straight / 8 : null))}</strong>
          </div>
          <div>
            <span className="muted small">Agent GPS</span>
            <strong>{timeAgo(order.agent_updated_at)}</strong>
          </div>
        </div>
      )}

      {!cancelled ? (
        <div className="card">
          <ol className="timeline">
            {STATUS_STEPS.map((s, i) => (
              <li key={s} className={i < stepIndex ? 'done' : i === stepIndex ? 'current' : ''}>
                <span className="dot" />
                <span>{STATUS_LABEL[s]}</span>
              </li>
            ))}
          </ol>
          {order.status === 'pending' && <p className="muted small">We are assigning the nearest Fuel Agent. You will be alerted.</p>}
          {order.status === 'assigned' && !agentPos && <p className="muted small">Agent assigned — waiting for their live GPS.</p>}
        </div>
      ) : (
        <div className="alert error">This order was cancelled.</div>
      )}

      {agent && (
        <div className="card agent-card">
          <div className="chat-avatar">🏍️</div>
          <div className="grow">
            <strong>{agent.full_name || 'Your Fuel Agent'}</strong>
            <span className="muted small">Fuel Agent</span>
          </div>
          {agent.phone && (
            <a className="icon-btn filled" href={`tel:${agent.phone}`} aria-label="Call agent">
              <PhoneIcon />
            </a>
          )}
        </div>
      )}

      <div className="card details">
        <div className="row-between"><span className="muted">For</span><span>{CATEGORY_LABEL[order.category]}{order.vehicle_info ? ` · ${order.vehicle_info}` : ''}</span></div>
        <div className="row-between"><span className="muted">Fuel</span><span>{Number(order.quantity)} {order.fuel_type === 'gas' ? 'kg' : 'L'} {order.fuel_type}</span></div>
        <div className="row-between"><span className="muted">Payment</span><span>{PAYMENT_LABEL[order.payment_method]}</span></div>
        {order.address && <div className="row-between"><span className="muted">Address</span><span className="right">{order.address}</span></div>}
        <div className="row-between total"><span>Total</span><span>{money(order.total)}</span></div>
      </div>

      <div className="btn-row">
        <button className="btn" onClick={() => navigate(isAdmin ? `/chat?thread=${order.customer_id}` : '/chat')}>💬 {isAdmin ? 'Message customer' : 'Chat with support'}</button>
        {(isAdmin || order.agent_id === user.id) && (
          <a className="btn" href={googleMapsDirections(dest, agentPos)} target="_blank" rel="noreferrer">
            <NavigateIcon width={16} height={16} /> Navigate
          </a>
        )}
        {canCancel && <button className="btn ghost danger" onClick={cancel}>Cancel order</button>}
      </div>
    </div>
  )
}
