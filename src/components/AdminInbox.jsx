import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { initials, timeAgo } from '../lib/format'
import ChatThread from './ChatThread'
import { Loader } from './RequireAuth'
import { PencilIcon } from './Icons'

/** Admin inbox with separate boxes for Customers and Fuel Agents. */
export default function AdminInbox() {
  const [params, setParams] = useSearchParams()
  const threadId = params.get('thread')
  const [box, setBox] = useState('customer')
  const [threads, setThreads] = useState(null)
  const [error, setError] = useState('')
  const [threadProfile, setThreadProfile] = useState(null)
  const [picker, setPicker] = useState(false)
  const [people, setPeople] = useState([])
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('admin_threads')
    if (e) setError(errText(e))
    setThreads(data || [])
  }, [])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`admin-inbox-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => load())
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [load])

  useEffect(() => {
    if (!threadId) {
      setThreadProfile(null)
      return
    }
    supabase.from('profiles').select('id,full_name,email,phone,role').eq('id', threadId).maybeSingle().then(({ data }) => setThreadProfile(data))
  }, [threadId])

  const openThread = (id) => {
    const next = new URLSearchParams(params)
    next.set('thread', id)
    setParams(next)
    setPicker(false)
  }
  const closeThread = () => {
    const next = new URLSearchParams(params)
    next.delete('thread')
    setParams(next)
    load()
  }

  const openPicker = async () => {
    setPicker(true)
    const { data } = await supabase.from('profiles').select('id,full_name,email,role').neq('role', 'admin').order('full_name')
    setPeople(data || [])
  }

  if (threadId) {
    return (
      <ChatThread
        key={threadId}
        threadId={threadId}
        title={threadProfile?.full_name || threadProfile?.email || 'Conversation'}
        subtitle={threadProfile ? `${threadProfile.role === 'agent' ? 'Fuel Agent' : 'Customer'} · ${threadProfile.email}` : ''}
        phone={threadProfile?.phone}
        onBack={closeThread}
      />
    )
  }

  const list = (threads || []).filter((t) => (box === 'agent' ? t.role === 'agent' : t.role === 'customer'))
  const unreadOf = (role) => (threads || []).filter((t) => t.role === role).reduce((s, t) => s + Number(t.unread || 0), 0)
  const filteredPeople = people.filter((p) =>
    `${p.full_name} ${p.email}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="inbox">
      <div className="tabs">
        <button className={box === 'customer' ? 'active' : ''} onClick={() => setBox('customer')}>
          Customers {unreadOf('customer') > 0 && <span className="count">{unreadOf('customer')}</span>}
        </button>
        <button className={box === 'agent' ? 'active' : ''} onClick={() => setBox('agent')}>
          Fuel Agents {unreadOf('agent') > 0 && <span className="count">{unreadOf('agent')}</span>}
        </button>
      </div>

      <button className="btn block" onClick={openPicker}><PencilIcon width={16} height={16} /> New message</button>

      {picker && (
        <div className="card">
          <div className="row-between">
            <h3>Start a conversation</h3>
            <button className="btn small ghost" onClick={() => setPicker(false)}>Close</button>
          </div>
          <input className="input" placeholder="Search name or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="people-list">
            {filteredPeople.map((p) => (
              <button key={p.id} className="thread-item" onClick={() => openThread(p.id)}>
                <div className="chat-avatar">{initials(p.full_name, p.email)}</div>
                <div className="thread-main">
                  <strong>{p.full_name || p.email}</strong>
                  <span>{p.role === 'agent' ? 'Fuel Agent' : 'Customer'} · {p.email}</span>
                </div>
              </button>
            ))}
            {filteredPeople.length === 0 && <p className="muted small">No people found.</p>}
          </div>
        </div>
      )}

      {error && <div className="alert error">{error}</div>}
      {threads === null ? (
        <Loader />
      ) : list.length === 0 ? (
        <p className="muted center pad">No conversations in this inbox yet.</p>
      ) : (
        <div className="thread-list">
          {list.map((t) => (
            <button key={t.thread_id} className={`thread-item ${Number(t.unread) > 0 ? 'unread' : ''}`} onClick={() => openThread(t.thread_id)}>
              <div className="chat-avatar">{initials(t.full_name, t.email)}</div>
              <div className="thread-main">
                <strong>{t.full_name || t.email}</strong>
                <span>{t.last_sender === t.thread_id ? '' : 'You: '}{t.last_body}</span>
              </div>
              <div className="thread-meta">
                <span>{timeAgo(t.last_at)}</span>
                {Number(t.unread) > 0 && <span className="count">{t.unread}</span>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
