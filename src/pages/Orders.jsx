import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useGeolocation, reverseGeocode, formatDistance } from '../lib/geo'
import { ACTIVE_STATUSES, CATEGORIES, CLOSED_STATUSES, PAYMENT_LABEL, money } from '../lib/format'
import {
  BaseMap, ClickToPlace, DraggableMarker, FlyTo, InvalidateSize, PointMarker, icons, DEFAULT_CENTER,
} from '../components/MapParts'
import OrderCard from '../components/OrderCard'
import { OrdersAdmin } from './AdminDashboard'
import { Loader } from '../components/RequireAuth'
import { CrosshairIcon } from '../components/Icons'

const TABS = [
  { id: 'new', label: 'New order' },
  { id: 'pending', label: 'Pending' },
  { id: 'previous', label: 'Previous' },
]

// The admin receives customers' orders here: new ones to assign, ones on delivery, and finished ones.
const ADMIN_TABS = [
  { id: 'new', label: 'New orders', view: 'pending' },
  { id: 'pending', label: 'Pending', view: 'in_progress' },
  { id: 'previous', label: 'Previous', view: 'closed' },
]

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'new'
  const { user, loading, isAdmin } = useAuth()

  if (!loading && user && isAdmin) {
    const current = ADMIN_TABS.find((t) => t.id === tab)
    return (
      <div className="page admin">
        <h1 className="page-title">Customer orders</h1>
        <div className="tabs">
          {ADMIN_TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setParams({ tab: t.id })}>
              {t.label}
            </button>
          ))}
        </div>
        <OrdersAdmin key={current.view} view={current.view} />
      </div>
    )
  }

  return (
    <div className="page">
      <h1 className="page-title">Orders</h1>
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setParams({ tab: t.id })}>
            {t.label}
          </button>
        ))}
      </div>
      {loading ? (
        <Loader />
      ) : !user ? (
        <div className="card center">
          <h3>Sign in to order fuel</h3>
          <p className="muted">You need an account so we can deliver and keep you updated.</p>
          <Link className="btn primary" to={`/signin?next=${encodeURIComponent(`/orders?tab=${tab}`)}`}>
            Sign in / Create account
          </Link>
          <p className="muted small">
            <Link to="/fuel-prices">See fuel prices</Link> · <Link to="/how-it-works">How it works</Link>
          </p>
        </div>
      ) : tab === 'new' ? (
        <NewOrder />
      ) : (
        <OrderList kind={tab} />
      )}
    </div>
  )
}

function OrderList({ kind }) {
  const { user } = useAuth()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const statuses = kind === 'pending' ? ACTIVE_STATUSES : CLOSED_STATUSES

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('orders')
      .select('*')
      .eq('customer_id', user.id)
      .in('status', statuses)
      .order('created_at', { ascending: false })
    if (e) setError(errText(e))
    setOrders(data || [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, kind])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`my-orders-${kind}-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `customer_id=eq.${user.id}` }, (p) => {
        if (p.eventType === 'UPDATE' && p.old?.status === p.new?.status) {
          return // only a location ping
        }
        load()
      })
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [load, kind, user.id])

  const cancel = async (id) => {
    if (!window.confirm('Cancel this order?')) return
    const { error: e } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id)
    if (e) window.alert(errText(e))
    load()
  }

  if (orders === null) return <Loader />
  return (
    <div className="stack">
      {error && <div className="alert error">{error}</div>}
      {orders.length === 0 && (
        <div className="card center">
          <p className="muted">{kind === 'pending' ? 'No pending orders.' : 'No previous orders yet.'}</p>
          <Link to="/orders?tab=new" className="btn primary">Order fuel</Link>
        </div>
      )}
      {orders.map((o) => (
        <OrderCard
          key={o.id}
          order={o}
          to={kind === 'pending' ? `/tracking/${o.id}` : undefined}
          actions={
            kind === 'pending' ? (
              <>
                <Link className="btn small primary" to={`/tracking/${o.id}`}>Track</Link>
                {['pending', 'assigned'].includes(o.status) && (
                  <button className="btn small ghost danger" onClick={() => cancel(o.id)}>Cancel</button>
                )}
              </>
            ) : null
          }
        />
      ))}
    </div>
  )
}

function NewOrder() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [prices, setPrices] = useState([])
  const [category, setCategory] = useState('car')
  const [fuelType, setFuelType] = useState('petrol')
  const [quantity, setQuantity] = useState('5')
  const [vehicle, setVehicle] = useState('')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [payment, setPayment] = useState('cash')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [pin, setPin] = useState(null)
  const [pinSource, setPinSource] = useState('gps') // 'gps' | 'manual'
  const [flyKey, setFlyKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const addressTouched = useRef(false)
  const flewOnce = useRef(false)

  const { position, errorText } = useGeolocation(true)

  useEffect(() => {
    supabase.from('fuel_prices').select('*').order('price', { ascending: false }).then(({ data, error: e }) => {
      if (e) setError(errText(e))
      setPrices(data || [])
    })
  }, [])

  useEffect(() => {
    if (profile?.phone && !phone) setPhone(profile.phone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.phone])

  // Follow GPS until the customer moves the pin by hand.
  useEffect(() => {
    if (!position || pinSource !== 'gps') return
    setPin({ lat: position.lat, lng: position.lng, accuracy: position.accuracy })
    if (!flewOnce.current) {
      flewOnce.current = true
      setFlyKey((k) => k + 1)
    }
  }, [position, pinSource])

  // Suggest an address for the pin.
  const pinKey = pin ? `${pin.lat.toFixed(4)},${pin.lng.toFixed(4)}` : ''
  useEffect(() => {
    if (!pin || addressTouched.current) return undefined
    const t = setTimeout(async () => {
      const a = await reverseGeocode(pin.lat, pin.lng)
      if (a && !addressTouched.current) setAddress(a)
    }, 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey])

  const selected = prices.find((p) => p.fuel_type === fuelType)
  const qty = Number(quantity)
  const total = useMemo(() => {
    if (!selected || !(qty > 0)) return 0
    return Number(selected.price) * qty + Number(selected.delivery_fee)
  }, [selected, qty])

  const placeManually = (p) => {
    setPinSource('manual')
    setPin({ ...p, accuracy: null })
  }

  const useGps = () => {
    setPinSource('gps')
    if (position) {
      setPin({ lat: position.lat, lng: position.lng, accuracy: position.accuracy })
      setFlyKey((k) => k + 1)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!pin) return setError('We need your location. Allow GPS or tap the map to drop a pin.')
    if (!(qty > 0) || qty > 1000) return setError('Enter a quantity between 1 and 1000.')
    if (!phone.trim()) return setError('Enter a phone number the agent can call.')
    setSubmitting(true)
    const { data, error: err } = await supabase
      .from('orders')
      .insert({
        customer_id: user.id,
        category,
        fuel_type: fuelType,
        quantity: qty,
        vehicle_info: vehicle.trim() || null,
        contact_phone: phone.trim(),
        payment_method: payment,
        address: address.trim() || null,
        notes: notes.trim() || null,
        lat: pin.lat,
        lng: pin.lng,
        accuracy: pin.accuracy ?? null,
      })
      .select()
      .single()
    setSubmitting(false)
    if (err) return setError(errText(err))
    if (!profile?.phone) supabase.from('profiles').update({ phone: phone.trim() }).eq('id', user.id).then(() => {})
    navigate(`/tracking/${data.id}`)
  }

  const unit = selected?.unit === 'kg' ? 'kg' : 'litres'

  return (
    <form className="stack" onSubmit={submit}>
      <div className="card">
        <h3>What needs fuel?</h3>
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c.id}
              className={`chip ${category === c.id ? 'active' : ''}`}
              onClick={() => {
                setCategory(c.id)
                if (c.id === 'home' && fuelType === 'petrol') setFuelType('gas')
              }}
            >
              <span>{c.icon}</span> {c.label}
            </button>
          ))}
        </div>
        {(category === 'car' || category === 'motorcycle') && (
          <label className="field">
            <span>Vehicle (make, colour, number plate)</span>
            <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="e.g. Silver Toyota Premio UBA 123X" />
          </label>
        )}
      </div>

      <div className="card">
        <div className="row-between">
          <h3>Fuel</h3>
          <Link to="/fuel-prices" className="small">All prices</Link>
        </div>
        <div className="fuel-grid">
          {prices.map((p) => (
            <button
              type="button"
              key={p.fuel_type}
              className={`fuel-option ${fuelType === p.fuel_type ? 'active' : ''}`}
              onClick={() => setFuelType(p.fuel_type)}
            >
              <strong>{p.label}</strong>
              <span>{money(p.price)} / {p.unit}</span>
            </button>
          ))}
          {prices.length === 0 && <p className="muted">Loading prices…</p>}
        </div>
        <label className="field">
          <span>Quantity ({unit})</span>
          <div className="qty">
            <button type="button" onClick={() => setQuantity(String(Math.max(1, (Number(quantity) || 0) - 1)))}>−</button>
            <input type="number" inputMode="decimal" min="1" max="1000" step="0.5" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
            <button type="button" onClick={() => setQuantity(String(Math.min(1000, (Number(quantity) || 0) + 1)))}>+</button>
          </div>
        </label>
      </div>

      <div className="card">
        <div className="row-between">
          <h3>Delivery location</h3>
          <button type="button" className="btn small ghost" onClick={useGps}>
            <CrosshairIcon width={16} height={16} /> My GPS
          </button>
        </div>
        <p className="muted small">
          {errorText
            ? `⚠️ ${errorText} You can still tap the map to drop a pin.`
            : pinSource === 'manual'
              ? '📌 Pin placed by hand. Drag it to adjust.'
              : position
                ? `📡 GPS accuracy ±${formatDistance(position.accuracy)} ${position.accuracy <= 30 ? '✅' : '— waiting for a better fix… you can also drag the pin'}`
                : '📡 Finding your exact GPS position…'}
        </p>
        <BaseMap center={pin || DEFAULT_CENTER} zoom={pin ? 17 : 12} height={260}>
          <InvalidateSize />
          <FlyTo point={pin} trigger={flyKey} />
          <ClickToPlace onPlace={placeManually} />
          {position && pinSource === 'manual' && <PointMarker point={position} icon={icons.me} />}
          {pinSource === 'gps' && pin?.accuracy > 0 && <PointMarker point={pin} icon={icons.me} />}
          <DraggableMarker point={pin} onMove={placeManually} />
        </BaseMap>
        <label className="field">
          <span>Address / landmark</span>
          <input
            value={address}
            onChange={(e) => {
              addressTouched.current = true
              setAddress(e.target.value)
            }}
            placeholder="e.g. Near Shell Kololo, opposite the blue gate"
          />
        </label>
      </div>

      <div className="card">
        <h3>Contact &amp; payment</h3>
        <label className="field">
          <span>Phone number</span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXX" required />
        </label>
        <div className="chips">
          {Object.entries(PAYMENT_LABEL).map(([id, label]) => (
            <button type="button" key={id} className={`chip ${payment === id ? 'active' : ''}`} onClick={() => setPayment(id)}>
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Notes for the agent (optional)</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything we should know?" />
        </label>
      </div>

      <div className="card summary">
        <div className="row-between"><span>Fuel ({qty > 0 ? qty : 0} {unit})</span><span>{money(selected ? Number(selected.price) * (qty > 0 ? qty : 0) : 0)}</span></div>
        <div className="row-between"><span>Delivery fee</span><span>{money(selected?.delivery_fee)}</span></div>
        <div className="row-between total"><span>Total</span><span>{money(total)}</span></div>
      </div>

      {error && <div className="alert error">{error}</div>}
      <button className="btn primary block big" disabled={submitting || !pin || !selected}>
        {submitting ? 'Placing order…' : `Place order · ${money(total)}`}
      </button>
    </form>
  )
}
