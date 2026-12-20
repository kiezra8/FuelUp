import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useRealtime } from '../context/RealtimeContext'
import { clock, initials } from '../lib/format'
import { BackIcon, FuelIcon, PhoneIcon, SendIcon } from './Icons'
import { showToast } from '../lib/notify'

function dayLabel(d) {
  const date = new Date(d)
  const today = new Date()
  const yest = new Date()
  yest.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return 'Today'
  if (date.toDateString() === yest.toDateString()) return 'Yesterday'
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

/**
 * Instagram-style chat with a pink background.
 * threadId = the customer's / agent's user id. Every thread is with the admin team.
 */
export default function ChatThread({ threadId, title, subtitle, phone, onBack }) {
  const { user, isAdmin } = useAuth()
  const { refreshUnread } = useRealtime()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  const markRead = useCallback(async () => {
    if (document.visibilityState !== 'visible') return
    await supabase.rpc('mark_thread_read', { p_thread: threadId })
    refreshUnread()
  }, [threadId, refreshUnread])

  useEffect(() => {
    let active = true
    setLoading(true)
    setMessages([])
    supabase
      .from('messages')
      .select('*')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true })
      .limit(500)
      .then(({ data, error: e }) => {
        if (!active) return
        if (e) setError(errText(e))
        setMessages(data || [])
        setLoading(false)
        markRead()
      })

    const ch = supabase
      .channel(`thread-${threadId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `thread_id=eq.${threadId}` }, (p) => {
        setMessages((prev) => (prev.some((m) => m.id === p.new.id) ? prev : [...prev, p.new]))
        if (p.new.sender_id !== user.id) markRead()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `thread_id=eq.${threadId}` }, (p) => {
        setMessages((prev) => prev.map((m) => (m.id === p.new.id ? { ...m, ...p.new } : m)))
      })
      .subscribe()

    const onVisible = () => markRead()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(ch)
    }
  }, [threadId, user.id, markRead])

  useLayoutEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, loading])

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    setError('')
    const tempId = `temp-${Date.now()}`
    setMessages((prev) => [...prev, { id: tempId, thread_id: threadId, sender_id: user.id, body, created_at: new Date().toISOString(), pending: true }])
    setText('')
    const { data, error: err } = await supabase.from('messages').insert({ thread_id: threadId, body }).select().single()
    setSending(false)
    if (err) {
      setError(errText(err))
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setText(body)
      return
    }
    setMessages((prev) => {
      const withoutTemp = prev.filter((m) => m.id !== tempId)
      return withoutTemp.some((m) => m.id === data.id) ? withoutTemp : [...withoutTemp, data]
    })
    showToast({ title: 'Message sent', body: body.length > 80 ? `${body.slice(0, 77)}…` : body, quiet: true })
    inputRef.current?.focus()
  }

  // A message is "mine" if I sent it; for admins, any admin reply counts as "ours" (sender ≠ thread owner).
  const isMine = (m) => (isAdmin ? m.sender_id !== threadId : m.sender_id === user.id)
  const lastMineIndex = messages.reduce((acc, m, i) => (isMine(m) ? i : acc), -1)

  let lastDay = ''
  return (
    <div className="chat">
      <header className="chat-header">
        {onBack && (
          <button className="icon-btn" onClick={onBack} aria-label="Back">
            <BackIcon />
          </button>
        )}
        <div className="chat-avatar">{isAdmin ? initials(title) : <FuelIcon width={20} height={20} />}</div>
        <div className="chat-title">
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
        {phone && (
          <a className="icon-btn" href={`tel:${phone}`} aria-label="Call">
            <PhoneIcon />
          </a>
        )}
      </header>

      <div className="chat-body">
        {loading && <div className="chat-empty">Loading messages…</div>}
        {!loading && messages.length === 0 && (
          <div className="chat-empty">
            <div className="chat-avatar big">{isAdmin ? initials(title) : <FuelIcon width={34} height={34} />}</div>
            <strong>{title}</strong>
            <span>{isAdmin ? 'No messages yet. Say hello!' : 'Send us a message — our team replies fast.'}</span>
          </div>
        )}
        {messages.map((m, i) => {
          const mine = isMine(m)
          const day = dayLabel(m.created_at)
          const showDay = day !== lastDay
          lastDay = day
          const next = messages[i + 1]
          const tail = !next || isMine(next) !== mine || dayLabel(next.created_at) !== day
          return (
            <div key={m.id}>
              {showDay && <div className="chat-day">{day}</div>}
              <div className={`bubble-row ${mine ? 'mine' : 'theirs'}`}>
                <div className={`bubble ${mine ? 'mine' : 'theirs'} ${tail ? 'tail' : ''} ${m.pending ? 'pending' : ''}`}>
                  <span className="bubble-text">{m.body}</span>
                  <span className="bubble-time">{clock(m.created_at)}</span>
                </div>
              </div>
              {i === lastMineIndex && mine && !m.pending && (
                <div className="seen">{m.read_at ? 'Seen' : 'Sent'}</div>
              )}
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {error && <div className="chat-error">{error}</div>}

      <form className="chat-input" onSubmit={send}>
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          placeholder="Message…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) send(e)
          }}
          maxLength={4000}
        />
        <button type="submit" disabled={!text.trim() || sending} aria-label="Send">
          <SendIcon />
        </button>
      </form>
    </div>
  )
}
