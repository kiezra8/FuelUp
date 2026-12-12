import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { money } from '../lib/format'
import { Loader } from '../components/RequireAuth'

/** Public page: today's fuel prices and delivery fees (set by the admin under Admin → Prices). */
export default function FuelPrices() {
  const [prices, setPrices] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase
      .from('fuel_prices')
      .select('*')
      .order('price', { ascending: false })
      .then(({ data, error: e }) => {
        if (e) setError(errText(e))
        setPrices(data || [])
      })
  }, [])

  return (
    <div className="page">
      <h1 className="page-title">Fuel prices today</h1>
      <p className="muted">
        Current Fuel Up prices for fuel delivered in Kampala. You see the full total, including delivery, before you place your order.
      </p>

      {error && <div className="alert error">{error}</div>}
      {prices === null ? (
        <Loader />
      ) : (
        <div className="price-list">
          {prices.map((p) => (
            <div key={p.fuel_type} className="card price-item">
              <div>
                <h2>{p.label}</h2>
                <span className="muted small">Delivery fee {money(p.delivery_fee)}</span>
              </div>
              <strong>
                {money(p.price)} <span className="muted small">/ {p.unit}</span>
              </strong>
            </div>
          ))}
          {prices.length === 0 && !error && <p className="muted">Prices will appear here soon.</p>}
        </div>
      )}

      <Link to="/orders?tab=new" className="btn primary block big">Order fuel now</Link>
      <p className="muted small center">
        Prices can change with the market. <Link to="/how-it-works">How Fuel Up works</Link>
      </p>
    </div>
  )
}
