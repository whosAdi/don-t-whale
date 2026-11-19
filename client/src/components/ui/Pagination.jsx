import Button from './Button'

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  className = '',
}) {
  if (totalPages <= 1) return null

  const currentPage = Math.min(Math.max(1, page), totalPages)
  const startPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4))
  const endPage = Math.min(totalPages, startPage + 4)
  const pages = Array.from(
    { length: endPage - startPage + 1 },
    (_, index) => startPage + index,
  )

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      <Button
        variant="secondary"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Go to previous page"
      >
        Previous
      </Button>
      {pages.map((pageNumber) => (
        <Button
          key={pageNumber}
          variant={pageNumber === currentPage ? 'primary' : 'secondary'}
          onClick={() => onPageChange(pageNumber)}
          aria-label={`Go to page ${pageNumber}`}
          aria-current={pageNumber === currentPage ? 'page' : undefined}
          className="size-10 min-h-10 px-0 py-0"
        >
          {pageNumber}
        </Button>
      ))}
      <Button
        variant="secondary"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label="Go to next page"
      >
        Next
      </Button>
    </nav>
  )
}
