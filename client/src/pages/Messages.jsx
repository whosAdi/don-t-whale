import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import { subscribeDirectMessages } from '../api/firestoreSocial'
import Avatar from '../components/ui/Avatar'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'

export default function Messages() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('with')
  const [members, setMembers] = useState(null)
  const [messages, setMessages] = useState(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    let active = true
    api.get('/members').then((response) => { if (active) setMembers(response.data.data.members) })
      .catch((requestError) => { if (active) { setMembers([]); setError(requestError.response?.data?.message || 'Unable to load members.') } })
    const unsubscribe = subscribeDirectMessages((items) => { if (active) setMessages(items) }, (requestError) => { if (active) { setMessages([]); setError(requestError.message || 'Unable to load messages.') } })
    return () => { active = false; unsubscribe() }
  }, [])

  const conversations = useMemo(() => {
    const byPerson = new Map()
    for (const message of messages || []) {
      const otherId = message.sender_id === String(user?.id) ? message.recipient_id : message.sender_id
      byPerson.set(otherId, message)
    }
    if (selectedId && !byPerson.has(selectedId)) byPerson.set(selectedId, null)
    return [...byPerson].sort((a, b) => String(b[1]?.created_at || '').localeCompare(String(a[1]?.created_at || '')))
  }, [messages, selectedId, user?.id])
  const selected = members?.find((member) => String(member.id) === selectedId)
  const thread = useMemo(() => (messages || []).filter((message) =>
    selectedId !== String(user?.id) && message.participants.includes(selectedId)
  ), [messages, selectedId, user?.id])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [thread.length, selectedId])

  const send = async (event) => {
    event.preventDefault()
    if (!selected || !draft.trim() || sending) return
    setSending(true)
    try {
      await api.post('/messages', { recipient_id: selectedId, body: draft })
      setDraft('')
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  return <div className="product-page mx-auto w-full max-w-[1200px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Messages.</h1>
    <p className="mt-3 text-slate-400">Private conversations with other members.</p>
    {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
    {!members || !messages ? <Card className="mt-8 p-6"><Loader label="Loading conversations…" /></Card> : <div className="mt-8 grid min-h-[540px] gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <Card as="aside" className="p-4" aria-label="Conversations">
        <div className="flex items-center justify-between gap-2 px-2"><h2 className="font-semibold text-white">Conversations</h2><Link to="/members" className="text-sm font-semibold text-teal-300 hover:underline">Find people</Link></div>
        {conversations.length ? <ul className="mt-4 space-y-1">{conversations.map(([id, latest]) => {
          const person = members.find((member) => String(member.id) === id)
          return <li key={id}><button type="button" onClick={() => setParams({ with: id })} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-white/5 ${selectedId === id ? 'bg-teal-400/10' : ''}`}><Avatar src={person?.avatar} name={person?.username || 'Member'} size="size-9" /><span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{person?.username || 'Member'}</span><span className="block truncate text-xs text-slate-400">{latest?.body || 'Start a conversation'}</span></span></button></li>
        })}</ul> : <p className="mt-5 px-2 text-sm text-slate-400">No conversations yet. Find a member to say hello.</p>}
      </Card>
      <Card as="section" className="flex min-h-[540px] flex-col p-4 sm:p-6" aria-label="Message thread">
        {selectedId ? <>
          <div className="border-b border-slate-700 pb-4"><h2 className="font-semibold text-white">{selected?.username || 'Member'}</h2>{selected && <Link to={`/users/${encodeURIComponent(selected.username)}`} className="text-xs text-teal-300 hover:underline">View profile</Link>}</div>
          <div className="flex-1 space-y-3 overflow-y-auto py-5" role="log" aria-label="Messages">{thread.length ? thread.map((message) => <div key={message.id} className={`flex ${message.sender_id === String(user?.id) ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${message.sender_id === String(user?.id) ? 'bg-teal-500 text-slate-950' : 'product-message-bubble--received bg-slate-800'}`}><p className="whitespace-pre-wrap break-words">{message.body}</p><time className="mt-1 block text-xs opacity-70">{new Date(String(message.created_at).replace(' ', 'T')).toLocaleString()}</time></div></div>) : <p className="text-sm text-slate-400">No messages yet. Say hello.</p>}<div ref={endRef} /></div>
          {selected ? <form onSubmit={send} className="flex gap-2 border-t border-slate-700 pt-4"><label htmlFor="message-draft" className="sr-only">Your message</label><input id="message-draft" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder={`Message ${selected.username}`} className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none" /><button type="submit" disabled={sending || !draft.trim()} className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-slate-950 disabled:opacity-50">Send</button></form> : <p className="border-t border-slate-700 pt-4 text-sm text-slate-400">This member is no longer available for new messages.</p>}
        </> : <div className="grid flex-1 place-items-center text-center text-slate-400"><div><p>Choose a conversation or find someone to message.</p><Link to="/members" className="mt-3 inline-block font-semibold text-teal-300 hover:underline">Find members</Link></div></div>}
      </Card>
    </div>}
  </div>
}
