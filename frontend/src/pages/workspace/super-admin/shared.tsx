import type { FormEventHandler, ReactNode } from 'react'

export const roleLabels: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
  CUSTOMER: 'Customer',
}

export const eventStatusLabels: Record<string, string> = {
  DRAFT: 'Draf',
  PENDING_REVIEW: 'Menunggu review',
  PUBLISHED: 'Terbit',
  ONGOING: 'Berlangsung',
  FINISHED: 'Selesai',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
}

export const taxBasisLabels: Record<string, string> = {
  TICKET_SUBTOTAL: 'Subtotal tiket',
  AFTER_DISCOUNT: 'Setelah diskon',
  AFTER_SERVICE_FEE: 'Setelah biaya layanan',
}

export const saFocusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
export const saButtonBase =
  `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border px-[14px] text-xs font-[650] no-underline transition-[background-color,border-color,color] duration-150 disabled:cursor-not-allowed disabled:opacity-55 ${saFocusRing}`
export const saButtonPrimary = `${saButtonBase} border-[#2877a8] bg-[#2877a8] text-white hover:border-[#1f658f] hover:bg-[#1f658f]`
export const saButtonQuiet = `${saButtonBase} border-line bg-white text-secondary hover:border-[#cbd5e1] hover:bg-[#f1f5f9]`
export const saButtonOutline = `${saButtonBase} border-line bg-white text-brand-deep hover:border-[#cbd5e1] hover:bg-[#f1f5f9]`
export const saButtonDanger = `${saButtonBase} border-[#a63d42] bg-[#a63d42] text-white`

export const saFieldGrowClass =
  'flex-[1_1_220px] [@media(max-width:680px)]:w-full [@media(max-width:680px)]:min-w-0'
export const saFilterActionsClass =
  'flex flex-wrap items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>button]:flex-[1_1_140px]'
export const saFormActionsClass = saFilterActionsClass
export const saFormHintClass = 'm-0 px-5 py-[18px] text-xs leading-[1.5] text-subtle'

export const saTableWrapClass =
  'w-full max-w-full overflow-x-auto [-webkit-overflow-scrolling:touch] [@media(max-width:680px)]:overflow-visible'
export const saTableClass =
  'w-full border-collapse table-auto [&_th]:border-b [&_th]:border-line-light [&_th]:px-[14px] [&_th]:py-3 [&_th]:text-left [&_th]:align-middle [&_th]:text-[10px] [&_th]:font-bold [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th]:[overflow-wrap:anywhere] [&_td]:border-b [&_td]:border-line-light [&_td]:px-[14px] [&_td]:py-3 [&_td]:text-left [&_td]:align-middle [&_td]:text-xs [&_td]:text-secondary [&_td]:[overflow-wrap:anywhere] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-[#fbfcfd] [@media(max-width:680px)]:block [@media(max-width:680px)]:[&_thead]:hidden [@media(max-width:680px)]:[&_tbody]:grid [@media(max-width:680px)]:[&_tbody]:gap-[10px] [@media(max-width:680px)]:[&_tbody]:p-3 [@media(max-width:680px)]:[&_tr]:block [@media(max-width:680px)]:[&_tr]:w-full [@media(max-width:680px)]:[&_tr]:rounded-[8px] [@media(max-width:680px)]:[&_tr]:border [@media(max-width:680px)]:[&_tr]:border-line-light [@media(max-width:680px)]:[&_tr]:bg-white [@media(max-width:680px)]:[&_td]:grid [@media(max-width:680px)]:[&_td]:min-h-11 [@media(max-width:680px)]:[&_td]:w-full [@media(max-width:680px)]:[&_td]:grid-cols-[minmax(92px,0.7fr)_minmax(0,1.3fr)] [@media(max-width:680px)]:[&_td]:items-center [@media(max-width:680px)]:[&_td]:gap-[10px] [@media(max-width:680px)]:[&_td]:border-b [@media(max-width:680px)]:[&_td]:border-line-light [@media(max-width:680px)]:[&_td:last-child]:border-b-0 [@media(max-width:680px)]:[&_td::before]:[content:attr(data-label)] [@media(max-width:680px)]:[&_td::before]:text-[10px] [@media(max-width:680px)]:[&_td::before]:font-bold [@media(max-width:680px)]:[&_td::before]:text-subtle'
export const saCellStrongClass = 'block text-xs font-[650] text-brand-navy'
export const saTableLinkClass =
  'inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent text-[11px] font-[650] text-brand-deep no-underline'
export const saTextLinkClass =
  'inline-flex min-h-11 items-center text-[11px] font-[650] text-brand-deep no-underline'
export const saFieldInputClass =
  'w-full box-border min-h-11 rounded-[7px] border border-line bg-white px-[10px] py-2 text-ink focus-visible:border-[#2877a8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'

export function SaCard({
  children,
  className = '',
  id,
}: {
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section
      id={id}
      className={`min-w-0 rounded-[10px] border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`.trim()}
    >
      {children}
    </section>
  )
}

export function SaCardHead({
  title,
  description,
  action,
  headingId,
}: {
  title: string
  description?: string
  action?: ReactNode
  headingId?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch">
      <div>
        <h2 id={headingId} className="m-0 text-[15px] font-[650] tracking-[-0.01em] text-brand-navy">
          {title}
        </h2>
        {description && <p className="mb-0 mt-1 text-xs leading-[1.45] text-subtle">{description}</p>}
      </div>
      {action && (
        <div className="flex-none [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:w-full">
          {action}
        </div>
      )}
    </div>
  )
}

const statToneBorder: Record<string, string> = {
  blue: '[border-left-color:#2877a8]',
  green: '[border-left-color:#3f8a67]',
  amber: '[border-left-color:#b98230]',
  slate: '[border-left-color:#64748b]',
}

export function SaStatCard({
  label,
  value,
  hint,
  tone = 'blue',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: 'blue' | 'green' | 'amber' | 'slate'
}) {
  return (
    <article
      className={`grid min-h-[116px] min-w-0 content-center gap-[6px] rounded-[9px] border border-l-[3px] border-line bg-white px-[18px] py-4 [@media(max-width:680px)]:min-h-[104px] ${statToneBorder[tone]}`}
    >
      <span className="text-[11px] font-semibold text-subtle">{label}</span>
      <strong className="min-w-0 text-[clamp(20px,2vw,26px)] font-[650] tracking-[-0.025em] text-brand-navy [overflow-wrap:anywhere]">
        {value}
      </strong>
      {hint && <small className="text-[10px] leading-[1.35] text-subtle">{hint}</small>}
    </article>
  )
}

export function SaFilters({
  onSubmit,
  children,
  label = 'Filter data',
}: {
  onSubmit: FormEventHandler<HTMLFormElement>
  children: ReactNode
  label?: string
}) {
  return (
    <form
      className="flex flex-wrap items-end gap-3 border-b border-line-light bg-[#fbfcfd] px-5 py-[14px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch"
      aria-label={label}
      onSubmit={onSubmit}
    >
      {children}
    </form>
  )
}

export function SaField({
  label,
  htmlFor,
  children,
  className = '',
}: {
  label: string
  htmlFor?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`grid min-w-[150px] gap-[6px] text-[11px] font-[650] text-subtle [&_input]:box-border [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:text-ink [&_select]:box-border [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-[7px] [&_select]:border [&_select]:border-line [&_select]:bg-white [&_select]:px-[10px] [&_select]:py-2 [&_select]:text-ink [&_textarea]:box-border [&_textarea]:min-h-[82px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[7px] [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-white [&_textarea]:px-[10px] [&_textarea]:py-2 [&_textarea]:text-ink [&_input:focus-visible]:border-[#2877a8] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_select:focus-visible]:border-[#2877a8] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_textarea:focus-visible]:border-[#2877a8] [&_textarea:focus-visible]:outline-3 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[rgba(11,98,168,0.24)] [@media(max-width:680px)]:w-full [@media(max-width:680px)]:min-w-0 ${className}`.trim()}
    >
      <span>{label}</span>
      {children}
    </label>
  )
}

export function SaPagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number
  totalPages: number
  total: number
  onPage: (page: number) => void
}) {
  if (totalPages <= 1) return null
  return (
    <nav
      className="flex min-h-16 items-center justify-between gap-3 border-t border-line-light px-5 py-[10px] text-[11px] text-subtle [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch"
      aria-label="Navigasi halaman"
    >
      <span>
        Halaman {page} dari {totalPages} ({total} data)
      </span>
      <div className="flex gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:flex-1">
        <button
          type="button"
          className={saButtonQuiet}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          className={saButtonQuiet}
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Berikutnya
        </button>
      </div>
    </nav>
  )
}

export function SaEmpty({ children }: { children: ReactNode }) {
  return <p className={saFormHintClass}>{children}</p>
}

export type SaTrendPoint = {
  id: string
  label: string
  value: number
  detail?: string
}

export function SaTrendChart({
  points,
  ariaLabel,
  formatValue,
  emptyText = 'Belum ada data untuk ditampilkan.',
}: {
  points: SaTrendPoint[]
  ariaLabel: string
  formatValue: (value: number) => string
  emptyText?: string
}) {
  if (points.length === 0) {
    return <p className={saFormHintClass}>{emptyText}</p>
  }

  const width = 720
  const height = 232
  const pad = { top: 18, right: 18, bottom: 34, left: 62 }
  const plotWidth = width - pad.left - pad.right
  const plotHeight = height - pad.top - pad.bottom
  const maxValue = Math.max(...points.map((point) => point.value), 1)
  const xFor = (index: number) =>
    pad.left + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth)
  const yFor = (value: number) => pad.top + plotHeight - (value / maxValue) * plotHeight
  const coords = points.map((point, index) => ({ x: xFor(index), y: yFor(point.value) }))
  const linePath = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ')
  const baseline = pad.top + plotHeight
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(2)} ${baseline} Z`
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const labelIndices = Array.from(
    new Set(
      [0, 0.25, 0.5, 0.75, 1]
        .map((ratio) => Math.round((points.length - 1) * ratio))
        .filter((index) => index >= 0 && index < points.length),
    ),
  )

  const formatAxis = (value: number) => {
    if (value >= 1_000_000_000) {
      return `${(value / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`
    }
    if (value >= 1_000_000) {
      return `${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`
    }
    if (value >= 1_000) {
      return `${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`
    }
    return value.toLocaleString('id-ID')
  }

  return (
    <div className="w-full min-w-0 overflow-hidden px-3 pb-3 pt-2">
      <svg
        className="block h-auto min-h-[220px] w-full"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {ticks.map((tick) => {
          const y = pad.top + plotHeight - tick * plotHeight
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className={
                  tick === 0
                    ? '[stroke:#cbd5e1] [stroke-width:1]'
                    : '[stroke:#edf1f5] [stroke-width:1]'
                }
              />
              <text
                x={pad.left - 10}
                y={y}
                className="text-[9px] [fill:#64748b]"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {formatAxis(maxValue * tick)}
              </text>
            </g>
          )
        })}
        <path d={areaPath} className="[fill:rgba(40,119,168,0.08)]" />
        <path
          d={linePath}
          className="[fill:none] [stroke:#2877a8] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.5]"
        />
        {points.length <= 31 &&
          coords.map((point, index) => (
            <circle
              key={points[index].id}
              cx={point.x}
              cy={point.y}
              r="2.4"
              className="[fill:#ffffff] [stroke:#2877a8] [stroke-width:2]"
            />
          ))}
        {labelIndices.map((index) => (
          <text
            key={points[index].id}
            x={coords[index].x}
            y={height - 9}
            className="text-[9px] [fill:#64748b]"
            textAnchor="middle"
          >
            {points[index].label}
          </text>
        ))}
      </svg>

      <details>
        <summary className="cursor-pointer py-1 text-xs font-semibold text-brand-navy">Lihat data grafik</summary>
        <div className={saTableWrapClass}>
          <table className={saTableClass}>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Nilai</th>
                {points.some((point) => point.detail) && <th>Rincian</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.id}>
                  <td data-label="Periode">{point.label}</td>
                  <td data-label="Nilai">{formatValue(point.value)}</td>
                  {points.some((item) => item.detail) && <td data-label="Rincian">{point.detail ?? '-'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

const escapeCsvValue = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const content = rows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
