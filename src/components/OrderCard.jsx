import { Link } from 'react-router-dom'
import { CATEGORY_LABEL, STATUS_LABEL, dateTime, money } from '../lib/format'
import { PinIcon } from './Icons'

export function StatusPill({ status }) {
  return <span className={`pill status-${status}`}>{STATUS_LABEL[status] || status}</span>
}

export default function OrderCard({ order, actions, to }) {
  const body = (
    <>
      <div className="order-card-top">
        <strong>Order #{order.order_no}</strong>
        <StatusPill status={order.status} />
      </div>
      <div className="order-card-mid">
        <span>{CATEGORY_LABEL[order.category]}</span>
        <span>
          {Number(order.quantity)} {order.fuel_type === 'gas' ? 'kg' : 'L'} · {order.fuel_type}
        </span>
      </div>
      {order.address && <div className="order-card-addr"><PinIcon width={14} height={14} /> {order.address}</div>}
      <div className="order-card-bottom">
        <span className="muted">{dateTime(order.created_at)}</span>
        <strong>{money(order.total)}</strong>
      </div>
    </>
  )
  return (
    <div className="order-card">
      {to ? <Link to={to} className="order-card-link">{body}</Link> : body}
      {actions && <div className="order-card-actions">{actions}</div>}
    </div>
  )
}
