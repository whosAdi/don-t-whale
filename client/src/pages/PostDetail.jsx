import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/axios'
import CommentThread from '../components/posts/CommentThread'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'
import Modal from '../components/ui/Modal'
import Avatar from '../components/ui/Avatar'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'

export default function PostDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { showToast } = useToast()
  const [post, setPost] = useState(null)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const load = useCallback(() => api.get(`/posts/${id}`).then((response) => { setPost(response.data.data.post); setReason(response.data.data.post.user_vote_reason || '') }), [id])
  useEffect(() => {
    let active = true
    api.get(`/posts/${id}`).then((response) => { if (active) { setPost(response.data.data.post); setReason(response.data.data.post.user_vote_reason || '') } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load this post.') })
    return () => { active = false }
  }, [id])
  const vote = async (verdict) => {
    setBusy(true)
    try { await api.put(`/posts/${id}/vote`, { verdict, reason }); await load(); showToast('Vote saved.') }
    catch (requestError) { showToast(requestError.response?.data?.message || 'Unable to save vote.', 'error') }
    finally { setBusy(false) }
  }
  const like = async () => {
    setBusy(true)
    try { await api[post.liked_by_me ? 'delete' : 'post'](`/posts/${id}/like`); await load() }
    catch (requestError) { showToast(requestError.response?.data?.message || 'Unable to update like.', 'error') }
    finally { setBusy(false) }
  }
  const report = async () => {
    if (reportReason.trim().length < 3) return showToast('Please give a reason for the report.', 'error')
    setBusy(true)
    try { await api.post('/reports', { target_type: 'post', target_id: Number(id), reason: reportReason.trim() }); setReporting(false); setReportReason(''); showToast('Report submitted for review.') }
    catch (requestError) { showToast(requestError.response?.data?.message || 'Unable to submit report.', 'error') }
    finally { setBusy(false) }
  }
  const count = Number(post?.vote_buy_count || 0) + Number(post?.vote_wait_count || 0) + Number(post?.vote_save_count || 0)
  return <div className="product-page product-decision mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    {error ? <Card className="p-6 text-rose-300" role="alert">{error}</Card> : !post ? <Card className="p-6"><Loader label="Loading post…" /></Card> : <>
      <Link to="/posts" className="product-back-link">← Back to Discover</Link>
      <div className="product-decision-meta"><span>{post.type}</span>{[post.game_title, post.item_name].filter(Boolean).join(' / ') || 'Community'}</div>
      <h1 className="text-[32px] font-bold text-white sm:text-[40px]">{post.title}</h1>
      <div className="mt-3 flex items-center gap-2 text-sm text-slate-400"><Link to={`/users/${encodeURIComponent(post.author_username)}`} className="inline-flex items-center gap-2 hover:text-teal-300"><Avatar src={post.author_avatar} name={post.author_username} size="size-7" />{post.author_username}</Link><span>· {new Date(post.created_at).toLocaleDateString()}</span></div>
      <div className="product-decision-grid mt-8 grid items-start gap-8 lg:grid-cols-[1.6fr_0.85fr]">
        <div className="product-decision-story">
          <h2>The short version</h2>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-200">{post.body}</p>
          <div className="mt-4 flex flex-wrap gap-5 text-sm"><button type="button" onClick={like} disabled={busy} className="text-teal-300 hover:underline">{post.liked_by_me ? 'Unlike' : 'Like'} • {post.like_count}</button>{String(user?.id) === String(post.user_id) ? <Link to={`/posts/${post.id}/edit`} className="text-teal-300 hover:underline">Edit post</Link> : <button type="button" onClick={() => setReporting(true)} className="text-slate-400 hover:text-teal-300">Report post</button>}</div>
          <div className="product-decision-comments"><h2>Advice from the community</h2><CommentThread post={post} userId={user?.id} onCountChange={() => {}} /></div>
        </div>
        <aside className="product-decision-rail">
          {post.type === 'evaluation' ? <>
            <h2>Community verdict</h2><p>{count} {count === 1 ? 'player weighed' : 'players weighed'} in</p>
            {['wait', 'save', 'buy'].map((verdict) => { const percent = count ? Math.round(Number(post[`vote_${verdict}_count`] || 0) / count * 100) : 0; return <div className={`product-verdict-row is-${verdict}`} key={verdict}><div><strong>{verdict}</strong><span>{percent}%</span></div><div className="product-progress"><span style={{ width: `${percent}%` }} /></div></div> })}
            <section><h2>What do you think?</h2><div className="product-vote-actions">{['buy', 'wait', 'save'].map((verdict) => <button type="button" key={verdict} className={post.user_vote === verdict ? 'is-active' : ''} onClick={() => vote(verdict)} disabled={busy}>{verdict}</button>)}</div><p>One vote per person. You can change it later.</p><label htmlFor="vote-reason">Reason (optional)</label><textarea id="vote-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} /></section>
            <section><h2>Price check</h2><div className="product-budget-line"><span>Current listed price</span><strong>{post.price == null ? '—' : `₱${Number(post.price).toLocaleString('en-PH')}`}</strong></div><Link to="/wishlist" className="product-rail-button">Open wishlist</Link></section>
          </> : <><h2>More conversations</h2><p>Find more advice from other players.</p><Link to="/posts" className="product-rail-button">Browse community</Link></>}
        </aside>
      </div>
      <Modal open={reporting} onClose={() => { if (!busy) setReporting(false) }} title="Report post" footer={<><Button variant="secondary" onClick={() => setReporting(false)} disabled={busy}>Cancel</Button><Button onClick={report} disabled={busy || reportReason.trim().length < 3}>Send report</Button></>}>
        <label htmlFor="report-reason" className="text-sm font-semibold text-slate-200">Why are you reporting this post?</label>
        <textarea id="report-reason" value={reportReason} onChange={(event) => setReportReason(event.target.value)} minLength={3} maxLength={500} rows={4} className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white" />
        <p className="mt-2 text-xs text-slate-400">Your reason is shared with moderators. You can report this post once.</p>
      </Modal>
    </>}
  </div>
}
