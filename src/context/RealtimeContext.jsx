import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { alertUser, askNotificationPermissionOnFirstTap } from '../lib/notify'
import { STATUS_LABEL } from '../lib/format'

const RealtimeContext = createContext({ unread: 0, refreshUnread: () => {}, newOrders: 0 })

/**
 * Global listener: loud alerts for new chat messages (everyone), new orders (admin),
 * newly assigned deliveries (agents) and order status changes (customers).
 */
export function RealtimeProvider({ children }) {
  const { user, profile } = useAuth()
  const [unread, setUnread] = useState(0)
  const [newOrders, setNewOrders] = useState(0) // admin: orders waiting for an agent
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

  const isAdminRole = profile?.role === 'admin'
  const refreshNewOrders = useCallback(async () => {
    if (!user || !isAdminRole) {
      setNewOrders(0)
      return
    }
    const { count, error } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')
    if (!error) setNewOrders(count || 0)
  }, [user, isAdminRole])

  useEffect(() => {
    refreshNewOrders()
  }, [refreshNewOrders])

  // Signed-in users: ask for notification permission on their first tap, so chat alerts reach them outside the app too.
  useEffect(() => (user ? askNotificationPermissionOnFirstTap() : undefined), [user])

  useEffect(() => {
    if (!user || !profile) return undefined
    const me = user.id
    const role = profile.role

    const channel = supabase.channel(`alerts-${me}-${role}`)

    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
      const m = payload.new
      if (!m || m.sender_id === me) return
      let title = '💬 Fuel Up Support'
      if (roleRef.current === 'admin') {
        // Admins are notified of every chat message: clients writing in, and other admins replying.
        const ids = [...new Set([m.sender_id, m.thread_id])]
        const { data } = await supabase.from('profiles').select('id,full_name,email,role').in('id', ids)
        const byId = Object.fromEntries((data || []).map((p) => [p.id, p]))
        const name = (p) => (p ? `${p.full_name || p.email}${p.role === 'agent' ? ' (Fuel Agent)' : ''}` : 'Someone')
        const sender = byId[m.sender_id]
        title = sender?.role === 'admin' ? `💬 ${name(sender)} → ${name(byId[m.thread_id])}` : `💬 ${name(sender)}`
      }
      alertUser({
        title,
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
          url: '/orders?tab=new',
          kind: 'order',
        })
        refreshNewOrders()
      })
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, (payload) => {
        if (payload.old?.status !== payload.new?.status) refreshNewOrders()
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
  }, [user, profile, refreshUnread, refreshNewOrders])

  const value = useMemo(() => ({ unread, refreshUnread, newOrders }), [unread, refreshUnread, newOrders])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime() {
  return useContext(RealtimeContext)
}
