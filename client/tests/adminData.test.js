import { describe, expect, test } from 'vitest'
import { pageRows, pendingFirst } from '../src/pages/admin/adminData'

describe('admin lists', () => {
  test('sorts rows and paginates after filtering', () => {
    const rows = [{ name: 'Zoe', count: 2 }, { name: 'Amy', count: 4 }, { name: 'Ben', count: 1 }]
    expect(pageRows(rows, { query: 'e', search: (row) => row.name, sort: 'name', page: 1, pageSize: 1 })).toMatchObject({
      total: 2, pages: 2, rows: [{ name: 'Ben', count: 1 }],
    })
    expect(pageRows(rows, { sort: 'count', direction: 'desc', page: 1, pageSize: 2 }).rows.map((row) => row.name)).toEqual(['Amy', 'Zoe'])
  })

  test('puts pending reports before reviewed reports, newest first within each group', () => {
    const reports = [
      { id: 1, status: 'resolved', created_at: '2026-11-25' },
      { id: 2, status: 'pending', created_at: '2026-11-20' },
      { id: 3, status: 'pending', created_at: '2026-11-24' },
    ]
    expect(pendingFirst(reports).map((item) => item.id)).toEqual([3, 2, 1])
  })
})
