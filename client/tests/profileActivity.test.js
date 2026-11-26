import { describe, expect, test } from 'vitest'
import { buildProfileActivity } from '../src/utils/profileActivity.js'

describe('profile activity', () => {
  test('shows only the member’s visible posts and comments on visible posts, newest first', () => {
    const posts = [
      { id: 1, user_id: 'a', title: 'Visible post', is_hidden: 0, created_at: '2026-11-01' },
      { id: 2, user_id: 'a', title: 'Hidden post', is_hidden: 1, created_at: '2026-11-04' },
      { id: 3, user_id: 'b', title: 'Another post', is_hidden: 0, created_at: '2026-11-02' },
    ]
    const comments = [
      { id: 4, user_id: 'a', post_id: 3, body: 'Visible comment', is_hidden: 0, created_at: '2026-11-03' },
      { id: 5, user_id: 'a', post_id: 2, body: 'On hidden post', is_hidden: 0, created_at: '2026-11-05' },
      { id: 6, user_id: 'a', post_id: 3, body: 'Hidden comment', is_hidden: 1, created_at: '2026-11-06' },
      { id: 7, user_id: 'b', post_id: 1, body: 'Other member', is_hidden: 0, created_at: '2026-11-07' },
    ]

    expect(buildProfileActivity('a', posts, comments)).toEqual([
      { id: 4, type: 'comment', post_id: 3, title: 'Another post', text: 'Visible comment', created_at: '2026-11-03' },
      { id: 1, type: 'post', post_id: 1, title: 'Visible post', text: '', created_at: '2026-11-01' },
    ])
  })
})
