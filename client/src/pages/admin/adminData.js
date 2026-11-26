const valueAt = (row, key) => typeof key === 'number' ? row.cells?.[key] : row[key]

export function pageRows(rows, { query = '', search = (row) => Object.values(row).join(' '), sort, direction = 'asc', page = 1, pageSize = 10 } = {}) {
  const needle = query.trim().toLowerCase()
  const filtered = needle ? rows.filter((row) => String(search(row)).toLowerCase().includes(needle)) : [...rows]
  if (sort !== undefined && sort !== null) filtered.sort((left, right) => {
    const a = valueAt(left, sort)
    const b = valueAt(right, sort)
    const result = typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true, sensitivity: 'base' })
    return direction === 'desc' ? -result : result
  })
  const size = Math.max(1, Number(pageSize) || 10)
  const pages = Math.max(1, Math.ceil(filtered.length / size))
  const currentPage = Math.min(Math.max(1, Number(page) || 1), pages)
  return { rows: filtered.slice((currentPage - 1) * size, currentPage * size), total: filtered.length, pages, page: currentPage }
}

export function pendingFirst(reports) {
  return [...reports].sort((left, right) => Number(right.status === 'pending') - Number(left.status === 'pending') ||
    String(right.created_at || '').localeCompare(String(left.created_at || '')))
}
