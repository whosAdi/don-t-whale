import { useState } from 'react'
import Card from '../ui/Card'
import { pageRows } from '../../pages/admin/adminData'

export default function DataTable({ headers, rows, empty = 'No records found.', label = 'Search table' }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(null)
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  const result = pageRows(rows, {
    query, sort, direction, page,
    search: (row) => row.searchText || row.cells.filter((cell) => typeof cell === 'string' || typeof cell === 'number').join(' '),
  })
  const chooseSort = (index) => {
    if (sort === index) setDirection((value) => value === 'asc' ? 'desc' : 'asc')
    else { setSort(index); setDirection('asc') }
    setPage(1)
  }
  return <Card className="admin-table overflow-x-auto p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <label className="text-xs text-slate-400">{label}<input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} className="ml-3 min-h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white" /></label>
      <span className="text-xs text-slate-400">{result.total} records</span>
    </div>
    {result.rows.length ? <table className="w-full min-w-[560px] text-left text-sm">
      <thead><tr>{headers.map((header, index) => <th key={header} className="pb-4 pr-5 text-[11px] font-bold uppercase text-slate-400">{header === 'Actions' ? header : <button type="button" onClick={() => chooseSort(index)} aria-label={`Sort by ${header}`} className="text-left hover:text-teal-300">{header}{sort === index ? direction === 'asc' ? ' ↑' : ' ↓' : ''}</button>}</th>)}</tr></thead>
      <tbody>{result.rows.map((row, index) => <tr key={row.key ?? index} className="border-t border-[#1e293b]">{row.cells.map((cell, cellIndex) => <td key={cellIndex} className="py-3 pr-5 align-top text-slate-200">{cell}</td>)}</tr>)}</tbody>
    </table> : <p className="text-sm text-slate-400">{empty}</p>}
    {result.pages > 1 && <div className="mt-4 flex items-center justify-end gap-3 text-sm text-slate-300"><button type="button" disabled={result.page === 1} onClick={() => setPage(result.page - 1)} className="disabled:opacity-40">Previous</button><span>Page {result.page} of {result.pages}</span><button type="button" disabled={result.page === result.pages} onClick={() => setPage(result.page + 1)} className="disabled:opacity-40">Next</button></div>}
  </Card>
}
