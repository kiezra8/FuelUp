import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { alertUser } from '../lib/notify'
import { STATUS_LABEL } from '../lib/format'

const RealtimeContext = createContext({ unread: 0, refreshUnread: () => {} })

/**
 * Global listener: loud alerts for new chat messages (everyone), new orders (admin),
 * newly assigned deliveries (agents) and order status changes (customers).
 */
export function RealtimeProvider({ children }) {
  const { user, profile } = useAuth()
  const [unread, setUnread] = useState(0)
  const roleRef = useRef(null)
  roleRef.current = profile?.role ?? null

  const refreshUnread = useCallback(async () => {
    if (!user) {
      setUnread(0)
      return
    }
    const { data, error } = await supabase.rpc('my_unread_count')
    if (!error) setUnread(Number(data) || 0)
  }, [user])

  useEffect(() => {
    refreshUnread()
  }, [refreshUnread, profile?.role])

  useEffect(() => {
    if (!user || !profile) return undefined
    const me = user.id
    const role = profile.role

    const channel = supabase.channel(`alerts-${me}-${role}`)

    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
      const m = payload.new
      if (!m || m.sender_id === me) return
      let from = 'Fuel Up Support'
      if (roleRef.current === 'admin') {
        const { data } = await supabase.from('profiles').select('full_name,email,role').eq('id', m.sender_id).maybeSingle()
        if (data) from = `${data.full_name || data.email}${data.role === 'agent' ? ' (Fuel Agent)' : ''}`
        // Another admin replied → not an incoming message for this admin.
        if (data?.role === 'admin') return
      }
      alertUser({
        title: `💬 ${from}`,
        body: m.body.length > 120 ? `${m.body.slice(0, 117)}…` : m.body,
        url: roleRef.current === 'admin' ? `/chat?thread=${m.thread_id}` : '/chat',
        kind: 'message',
      })
      refreshUnread()
    })

    if (role === 'admin') {
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        const o = payload.new
        alertUser({
          title: `⛽ New order #${o.order_no}`,
          body: `${o.quantity} × ${o.fuel_type} — tap to assign an agent`,
          url: '/admin',
          kind: 'order',
        })
      })
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'agent_applications' }, (payload) => {
        alertUser({
          title: '🧑‍🔧 New fuel agent application',
          body: `${payload.new.full_name} (${payload.new.email})`,
          url: '/admin?tab=applications',
          kind: 'order',
        })
      })
    }

    if (role === 'agent') {
      channel.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `agent_id=eq.${me}` },
        (payload) => {
          const o = payload.new
          const old = payload.old || {}
          if (old.agent_id !== me && o.agent_id === me) {
            alertUser({
              title: `🚚 New delivery #${o.order_no}`,
              body: `${o.quantity} × ${o.fuel_type}${o.address ? ` → ${o.address}` : ''}`,
              url: '/agent',
              kind: 'order',
            })
          } else if (o.status === 'cancelled' && old.status !== 'cancelled') {
            alertUser({ title: `Order #${o.order_no} cancelled`, body: 'This delivery was cancelled.', url: '/agent', kind: 'order' })
          }
        },
      )
    }

    if (role === 'customer') {
      channel.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `customer_id=eq.${me}` },
        (payload) => {
          const o = payload.new
          const old = payload.old || {}
          if (old.status && o.status !== old.status) {
            alertUser({
              title: `Order #${o.order_no}: ${STATUS_LABEL[o.status]}`,
              body: o.status === 'arrived' ? 'Your fuel agent has arrived!' : 'Tap to track your delivery.',
              url: `/tracking/${o.id}`,
              kind: 'order',
            })
          }
        },
      )
    }

    channel.subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, profile, refreshUnread])

  const value = useMemo(() => ({ unread, refreshUnread }), [unread, refreshUnread])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime() {
  return useContext(RealtimeContext)
}
