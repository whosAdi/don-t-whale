import { useEffect, useMemo, useState } from 'react'
import api from '../../api/axios'
import Button from '../ui/Button'
import Card from '../ui/Card'
import ConfirmDialog from '../ui/ConfirmDialog'
import EmptyState from '../ui/EmptyState'
import Loader from '../ui/Loader'
import Modal from '../ui/Modal'
import Avatar from '../ui/Avatar'
import { useToast } from '../../context/useToast'

const dateLabel = (value) => {
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function CommentNode({
  comment,
  depth,
  userId,
  locked,
  replyTargetId,
  setReplyTargetId,
  replyBody,
  setReplyBody,
  onReply,
  onEdit,
  onDelete,
  onLike,
  onReport,
  editingId,
  setEditingId,
  editBody,
  setEditBody,
  busyId,
}) {
  const isOwner = String(comment.user_id) === String(userId)
  const isEditing = Number(editingId) === Number(comment.id)
  const isReplying = Number(replyTargetId) === Number(comment.id)

  return (
    <article className={`min-w-0 ${depth > 0 ? 'ml-3 border-l border-white/10 pl-3 sm:ml-5 sm:pl-4' : ''}`}>
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar src={comment.author_avatar} name={comment.author_username} size="size-7" />
            <div className="min-w-0">
              <p className="wrap-break-word text-sm font-semibold text-slate-100">{comment.author_username}</p>
              <p className="mt-0.5 text-xs text-slate-500">{dateLabel(comment.created_at)}</p>
            </div>
          </div>
          {isOwner && !isEditing && (
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                className="min-h-8 px-2 py-1 text-xs"
                onClick={() => {
                  setEditingId(comment.id)
                  setEditBody(comment.body)
                  setReplyTargetId(null)
                }}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                className="min-h-8 px-2 py-1 text-xs text-rose-300 hover:text-rose-200"
                onClick={() => onDelete(comment)}
              >
                Delete
              </Button>
            </div>
          )}
        </div>

        {isEditing ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              onEdit(comment)
            }}
          >
            <textarea
              aria-label="Edit comment"
              value={editBody}
              onChange={(event) => setEditBody(event.target.value)}
              maxLength={5000}
              rows={3}
              required
              className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 focus:border-teal-300/50 focus:outline-none focus:ring-2 focus:ring-teal-300/15"
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setEditingId(null)}
                disabled={busyId === comment.id}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busyId === comment.id || !editBody.trim()}>
                {busyId === comment.id ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </form>
        ) : (
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">
            {comment.body}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant={comment.liked_by_me ? 'secondary' : 'ghost'}
            className={`min-h-8 px-2 py-1 text-xs ${comment.liked_by_me ? 'text-rose-300' : ''}`}
            onClick={() => onLike(comment)}
            disabled={busyId === comment.id}
            aria-label={comment.liked_by_me ? 'Unlike comment' : 'Like comment'}
          >
            <span aria-hidden="true">{comment.liked_by_me ? '♥' : '♡'}</span>
            Like · {Number(comment.like_count)}
          </Button>
          {!locked && !isEditing && (
            <Button
              variant="ghost"
              className="min-h-8 px-2 py-1 text-xs"
              onClick={() => {
                setReplyTargetId(isReplying ? null : comment.id)
                setReplyBody('')
                setEditingId(null)
              }}
            >
              {isReplying ? 'Cancel reply' : 'Reply'}
            </Button>
          )}
          {!isOwner && <Button variant="ghost" className="min-h-8 px-2 py-1 text-xs" onClick={() => onReport(comment)} disabled={busyId === comment.id}>Report</Button>}
        </div>

        {isReplying && (
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault()
              onReply(comment)
            }}
          >
            <label className="sr-only" htmlFor={`reply-${comment.id}`}>
              Reply to {comment.author_username}
            </label>
            <textarea
              id={`reply-${comment.id}`}
              value={replyBody}
              onChange={(event) => setReplyBody(event.target.value)}
              maxLength={5000}
              rows={3}
              required
              placeholder={`Reply to ${comment.author_username}…`}
              className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-300/50 focus:outline-none focus:ring-2 focus:ring-teal-300/15"
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={busyId === comment.id || !replyBody.trim()}>
                {busyId === comment.id ? 'Replying…' : 'Reply'}
              </Button>
            </div>
          </form>
        )}
      </div>
      {comment.children.length > 0 && (
        <div className="mt-2 space-y-2">
          {comment.children.map((child) => (
            <CommentNode
              key={child.id}
              comment={child}
              depth={depth + 1}
              userId={userId}
              locked={locked}
              replyTargetId={replyTargetId}
              setReplyTargetId={setReplyTargetId}
              replyBody={replyBody}
              setReplyBody={setReplyBody}
              onReply={onReply}
              onEdit={onEdit}
              onDelete={onDelete}
              onLike={onLike}
              onReport={onReport}
              editingId={editingId}
              setEditingId={setEditingId}
              editBody={editBody}
              setEditBody={setEditBody}
              busyId={busyId}
            />
          ))}
        </div>
      )}
    </article>
  )
}

export default function CommentThread({ post, userId, onCountChange }) {
  const { showToast } = useToast()
  const [comments, setComments] = useState([])
  const [locked, setLocked] = useState(Boolean(post.is_locked))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [newBody, setNewBody] = useState('')
  const [replyTargetId, setReplyTargetId] = useState(null)
  const [replyBody, setReplyBody] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editBody, setEditBody] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [commentToDelete, setCommentToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [reportingComment, setReportingComment] = useState(null)
  const [reportReason, setReportReason] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/posts/${post.id}/comments`)
      .then((response) => {
        if (!active) return
        const data = response.data.data
        setComments(data.comments)
        setLocked(Boolean(data.post.is_locked))
        setError('')
        onCountChange(post.id, data.comments.length)
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to load comments.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [post.id, refreshKey, onCountChange])

  const refresh = () => {
    setLoading(true)
    setError('')
    setRefreshKey((key) => key + 1)
  }

  const commentTree = useMemo(() => {
    const nodes = new Map(
      comments.map((comment) => [Number(comment.id), { ...comment, children: [] }]),
    )
    const roots = []

    for (const comment of comments) {
      const node = nodes.get(Number(comment.id))
      const parent = comment.parent_id == null
        ? null
        : nodes.get(Number(comment.parent_id))
      if (parent) parent.children.push(node)
      else roots.push(node)
    }

    return roots
  }, [comments])

  const submitComment = async (body, parentId = null) => {
    setBusyId(parentId || 'new')
    try {
      await api.post(`/posts/${post.id}/comments`, {
        body: body.trim(),
        ...(parentId ? { parent_id: parentId } : {}),
      })
      setNewBody('')
      setReplyBody('')
      setReplyTargetId(null)
      showToast(parentId ? 'Reply added.' : 'Comment added.')
      refresh()
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to add comment.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const updateComment = async (comment) => {
    setBusyId(comment.id)
    try {
      await api.patch(`/posts/${post.id}/comments/${comment.id}`, {
        body: editBody.trim(),
      })
      setEditingId(null)
      showToast('Comment updated.')
      refresh()
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to update comment.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const deleteComment = async () => {
    if (!commentToDelete) return
    setDeleting(true)
    try {
      await api.delete(`/posts/${post.id}/comments/${commentToDelete.id}`)
      setCommentToDelete(null)
      showToast('Comment deleted.')
      refresh()
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to delete comment.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const toggleLike = async (comment) => {
    setBusyId(comment.id)
    try {
      const response = comment.liked_by_me
        ? await api.delete(`/posts/${post.id}/comments/${comment.id}/like`)
        : await api.post(`/posts/${post.id}/comments/${comment.id}/like`)
      const { liked, likeCount } = response.data.data
      setComments((current) =>
        current.map((item) =>
          Number(item.id) === Number(comment.id)
            ? { ...item, liked_by_me: liked, like_count: likeCount }
            : item,
        ),
      )
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to update comment like.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const reportComment = async () => {
    if (!reportingComment || reportReason.trim().length < 3) return
    setBusyId(reportingComment.id)
    try {
      await api.post('/reports', { target_type: 'comment', target_id: reportingComment.id, reason: reportReason.trim() })
      setReportingComment(null)
      setReportReason('')
      showToast('Report submitted for review.')
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to submit report.', 'error')
    } finally { setBusyId(null) }
  }

  return (
    <section className="mt-5 border-t border-white/[0.08] pt-4" aria-label={`Comments on ${post.title}`}>
      {!locked ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submitComment(newBody)
          }}
          className="mb-4 space-y-2"
        >
          <label htmlFor={`comment-${post.id}`} className="text-sm font-medium text-slate-200">
            Join the discussion
          </label>
          <textarea
            id={`comment-${post.id}`}
            value={newBody}
            onChange={(event) => setNewBody(event.target.value)}
            maxLength={5000}
            rows={3}
            required
            placeholder="Write a thoughtful comment…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-300/50 focus:outline-none focus:ring-2 focus:ring-teal-300/15"
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={!newBody.trim() || busyId === 'new'}>
              {busyId === 'new' ? 'Commenting…' : 'Comment'}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mb-4 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-3 text-sm text-slate-400">
          This post is locked. New comments and replies are disabled.
        </p>
      )}

      {loading ? (
        <Card className="p-3"><Loader label="Loading comments…" className="py-4" /></Card>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          {error}
        </p>
      ) : commentTree.length === 0 ? (
        <EmptyState
          title="No comments yet"
          description={locked ? 'This post is locked.' : 'Be the first to share a helpful reply.'}
          className="py-6"
        />
      ) : (
        <div className="space-y-2">
          {commentTree.map((comment) => (
            <CommentNode
              key={comment.id}
              comment={comment}
              depth={0}
              userId={userId}
              locked={locked}
              replyTargetId={replyTargetId}
              setReplyTargetId={setReplyTargetId}
              replyBody={replyBody}
              setReplyBody={setReplyBody}
              onReply={(parent) => submitComment(replyBody, parent.id)}
              onEdit={updateComment}
              onDelete={setCommentToDelete}
              onLike={toggleLike}
              onReport={(comment) => { setReportingComment(comment); setReportReason('') }}
              editingId={editingId}
              setEditingId={setEditingId}
              editBody={editBody}
              setEditBody={setEditBody}
              busyId={busyId}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(commentToDelete)}
        onClose={() => {
          if (!deleting) setCommentToDelete(null)
        }}
        onConfirm={deleteComment}
        title="Delete comment?"
        message="Delete this comment and its replies? This cannot be undone."
        confirmText="Delete comment"
        busy={deleting}
      />
      <Modal open={Boolean(reportingComment)} onClose={() => { if (busyId == null) setReportingComment(null) }} title="Report comment" footer={<><Button variant="secondary" onClick={() => setReportingComment(null)} disabled={busyId != null}>Cancel</Button><Button onClick={reportComment} disabled={busyId != null || reportReason.trim().length < 3}>Send report</Button></>}>
        <label htmlFor="comment-report-reason" className="text-sm font-semibold text-slate-200">Why are you reporting this comment?</label>
        <textarea id="comment-report-reason" value={reportReason} onChange={(event) => setReportReason(event.target.value)} minLength={3} maxLength={500} rows={4} className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white" />
        <p className="mt-2 text-xs text-slate-400">Your reason is shared with moderators. You can report this comment once.</p>
      </Modal>
    </section>
  )
}
