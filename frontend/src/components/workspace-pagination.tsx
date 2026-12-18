import { cn } from '../lib/cn'

type PageItem = number | 'ellipsis-left' | 'ellipsis-right'

const cellClass =
  'inline-flex min-h-9 min-w-9 items-center justify-center border-0 bg-white px-2.5 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-[rgba(11,98,168,0.24)] motion-reduce:transition-none [@media(max-width:520px)]:min-h-10'
const buttonClass = `${cellClass} cursor-pointer text-secondary enabled:hover:bg-[#f6f8fb] enabled:hover:text-ink disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:text-[#a7b4c4]`
const activeClass = `${cellClass} bg-brand-light font-bold text-brand-deep`
const ellipsisClass = `${cellClass} cursor-default select-none text-subtle`

function getPageItems(currentPage: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 'ellipsis-right', totalPages - 2, totalPages - 1, totalPages]
  }
  if (currentPage >= totalPages - 2) {
    return [1, 2, 'ellipsis-left', totalPages - 2, totalPages - 1, totalPages]
  }
  return [1, 'ellipsis-left', currentPage - 1, currentPage, currentPage + 1, 'ellipsis-right', totalPages]
}

export function WorkspacePagination({
  page,
  totalPages,
  onPage,
  ariaLabel = 'Navigasi halaman',
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
  ariaLabel?: string
}) {
  if (totalPages <= 1) return null
  const currentPage = Math.min(Math.max(page, 1), totalPages)
  const items = getPageItems(currentPage, totalPages)

  return (
    <div className="max-w-full overflow-x-auto">
      <nav
        aria-label={ariaLabel}
        className="inline-flex items-center divide-x divide-[#d6e0ec] overflow-hidden rounded-[8px] border border-[#d6e0ec] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
      >
        <button
          type="button"
          className={cn(buttonClass, 'gap-1 px-3')}
          aria-label="Halaman sebelumnya"
          disabled={currentPage <= 1}
          onClick={() => onPage(currentPage - 1)}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-3.5 w-3.5 flex-none">
            <path d="m12 5-5 5 5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="whitespace-nowrap [@media(max-width:520px)]:hidden">Sebelumnya</span>
        </button>

        {items.map((item) =>
          typeof item === 'number' ? (
            item === currentPage ? (
              <span key={item} aria-current="page" className={activeClass}>
                {item}
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className={buttonClass}
                aria-label={`Halaman ${item}`}
                onClick={() => onPage(item)}
              >
                {item}
              </button>
            )
          ) : (
            <span key={item} aria-hidden="true" className={ellipsisClass}>
              …
            </span>
          ),
        )}

        <button
          type="button"
          className={cn(buttonClass, 'gap-1 px-3')}
          aria-label="Halaman berikutnya"
          disabled={currentPage >= totalPages}
          onClick={() => onPage(currentPage + 1)}
        >
          <span className="whitespace-nowrap [@media(max-width:520px)]:hidden">Berikutnya</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-3.5 w-3.5 flex-none">
            <path d="m8 5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </nav>
    </div>
  )
}
