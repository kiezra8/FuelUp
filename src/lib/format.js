export const CURRENCY = 'UGX'

export function money(n) {
  const v = Number(n || 0)
  return `${CURRENCY} ${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export const STATUS_LABEL = {
  pending: 'Waiting for agent',
  assigned: 'Agent assigned',
  en_route: 'On the way',
  arrived: 'Agent arrived',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const STATUS_STEPS = ['pending', 'assigned', 'en_route', 'arrived', 'delivered']
export const ACTIVE_STATUSES = ['pending', 'assigned', 'en_route', 'arrived']
export const CLOSED_STATUSES = ['delivered', 'cancelled']

export const CATEGORIES = [
  { id: 'car', label: 'Car', icon: '🚗' },
  { id: 'motorcycle', label: 'Motorcycle', icon: '🏍️' },
  { id: 'home', label: 'Home use', icon: '🏠' },
  { id: 'generator', label: 'Generator', icon: '⚡' },
  { id: 'other', label: 'Other', icon: '⛽' },
]

export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, `${c.icon} ${c.label}`]))

export const PAYMENT_LABEL = {
  cash: 'Cash on delivery',
  mobile_money: 'Mobile Money',
  card: 'Card on delivery',
}

export function timeAgo(date) {
  if (!date) return ''
  const s = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000))
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  return new Date(date).toLocaleDateString()
}

export function clock(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function dateTime(date) {
  return new Date(date).toLocaleString([], {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export function initials(name, email) {
  const src = (name || email || '?').trim()
  const parts = src.split(/[\s@._-]+/).filter(Boolean)
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase()
}
