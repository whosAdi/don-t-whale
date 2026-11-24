import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/axios'
import CommentThread from '../components/posts/CommentThread'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'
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
  return <div className="mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    {error ? <Card className="p-6 text-rose-300" role="alert">{error}</Card> : !post ? <Card className="p-6"><Loader label="Loading post…" /></Card> : <>
      <h1 className="text-[32px] font-bold text-white sm:text-[40px]">{post.title}</h1>
      <p className="mt-3 text-sm text-slate-400">{post.category_name || post.type} • {post.game_title || 'Community'} • {post.author_username} • {new Date(post.created_at).toLocaleDateString()}</p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.6fr_0.85fr]">
        <Card className="p-6">
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-200">{post.body}</p>
          <div className="mt-4 flex flex-wrap gap-5 text-sm"><button type="button" onClick={like} disabled={busy} className="text-teal-300 hover:underline">{post.liked_by_me ? 'Unlike' : 'Like'} • {post.like_count}</button>{String(user?.id) === String(post.user_id) ? <Link to={`/posts/${post.id}/edit`} className="text-teal-300 hover:underline">Edit post</Link> : <button type="button" onClick={() => setReporting((value) => !value)} className="text-slate-400 hover:text-teal-300">Report post</button>}</div>
          {reporting && <div className="mt-5 space-y-3"><label htmlFor="report-reason" className="text-sm font-semibold">Why are you reporting this post?</label><textarea id="report-reason" value={reportReason} onChange={(event) => setReportReason(event.target.value)} maxLength={500} rows={3} className="w-full rounded-xl border border-[#1e293b] bg-[#0f172a] p-3 text-sm" /><Button onClick={report} disabled={busy}>Submit report</Button></div>}
          {post.type === 'evaluation' && <div className="mt-6 border-t border-[#1e293b] pt-6">
            <h2 className="text-xl font-bold">Should you buy it?</h2>
            <p className="mt-2 text-sm text-slate-400">{count} player {count === 1 ? 'vote' : 'votes'} • Your vote: {post.user_vote || 'none yet'}</p>
            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-[#1e293b]">{[['buy', 'bg-teal-400'], ['wait', 'bg-sky-400'], ['save', 'bg-violet-400']].map(([verdict, color]) => <span key={verdict} className={color} style={{ width: count ? `${Number(post[`vote_${verdict}_count`] || 0) / count * 100}%` : 0 }} />)}</div>
            <div className="mt-3 flex gap-5 text-xs text-slate-400"><span>Buy {post.vote_buy_count}</span><span>Wait {post.vote_wait_count}</span><span>Save {post.vote_save_count}</span></div>
            <label htmlFor="vote-reason" className="mt-5 block text-sm font-semibold">Reason (optional)</label>
            <textarea id="vote-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} className="mt-2 w-full rounded-xl border border-[#1e293b] bg-[#0f172a] p-3 text-sm" />
            <div className="mt-4 flex gap-3">{['buy', 'wait', 'save'].map((verdict) => <Button key={verdict} variant={post.user_vote === verdict ? 'primary' : 'secondary'} onClick={() => vote(verdict)} disabled={busy}>{verdict.toUpperCase()}</Button>)}</div>
          </div>}
          <div className="mt-6 border-t border-[#1e293b] pt-6"><CommentThread post={post} userId={user?.id} onCountChange={() => {}} /></div>
        </Card>
        <Card className="p-6"><h2 className="text-xl font-bold">More conversations</h2><p className="mt-4 text-sm text-slate-400">Find more advice from other players.</p><Link to="/posts" className="mt-4 inline-block text-sm text-teal-300 hover:underline">Browse community</Link></Card>
      </div>
    </>}
  </div>
}
