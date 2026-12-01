import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { distanceMeters, useGeolocation } from '../lib/geo'

const LIVE = ['assigned', 'en_route', 'arrived']

/**
 * For fuel agents: while they have an active delivery, stream their GPS position
 * into the order so the customer (and admin) can watch them move on the map.
 */
export default function AgentBroadcaster() {
  const { user, isAgent } = useAuth()
  const [activeIds, setActiveIds] = useState([])

  useEffect(() => {
    if (!user || !isAgent) {
      setActiveIds([])
      return undefined
    }
    const load = async () => {
      const { data } = await supabase.from('orders').select('id').eq('agent_id', user.id).in('status', LIVE)
      setActiveIds((data || []).map((o) => o.id))
    }
    load()
    const ch = supabase
      .channel(`agent-orders-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `agent_id=eq.${user.id}` }, (p) => {
        // Ignore our own location pings; reload only when status/assignment changes.
        if (p.eventType !== 'UPDATE' || p.old?.status !== p.new?.status || p.old?.agent_id !== p.new?.agent_id) load()
      })
      .subscribe()
    // Also re-check when an order is taken away from this agent (filter no longer matches).
    const t = setInterval(load, 30000)
    return () => {
      clearInterval(t)
      supabase.removeChannel(ch)
    }
  }, [user, isAgent])

  const { position } = useGeolocation(activeIds.length > 0)
  const lastSent = useRef(null)

  useEffect(() => {
    if (!position || activeIds.length === 0) return
    const prev = lastSent.current
    const moved = prev ? distanceMeters(prev, position) : Infinity
    const elapsed = prev ? Date.now() - prev.sentAt : Infinity
    if (moved < 8 && elapsed < 10000) return
    lastSent.current = { ...position, sentAt: Date.now() }
    supabase
      .from('orders')
      .update({
        agent_lat: position.lat,
        agent_lng: position.lng,
        agent_accuracy: position.accuracy,
        agent_heading: position.heading,
        agent_updated_at: new Date().toISOString(),
      })
      .in('id', activeIds)
      .then(() => {})
  }, [position, activeIds])

  return null
}
