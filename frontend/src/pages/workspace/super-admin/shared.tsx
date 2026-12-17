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
    <section id={id} className={`sa-card ${className}`.trim()}>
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
    <div className="sa-card-head">
      <div>
        <h2 id={headingId}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="sa-card-action">{action}</div>}
    </div>
  )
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
    <article className={`sa-stat sa-stat-${tone}`}>
      <span className="sa-stat-label">{label}</span>
      <strong className="sa-stat-value">{value}</strong>
      {hint && <small className="sa-stat-hint">{hint}</small>}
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
    <form className="sa-filters" aria-label={label} onSubmit={onSubmit}>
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
    <label htmlFor={htmlFor} className={`sa-field ${className}`.trim()}>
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
    <nav className="sa-pagination" aria-label="Navigasi halaman">
      <span>
        Halaman {page} dari {totalPages} ({total} data)
      </span>
      <div className="sa-pagination-actions">
        <button
          type="button"
          className="sa-btn sa-btn-quiet"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          className="sa-btn sa-btn-quiet"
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
  return <p className="sa-empty-card">{children}</p>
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
    return <p className="sa-empty-card">{emptyText}</p>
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
    <div className="sa-chart-wrap">
      <svg
        className="sa-chart"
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
                className={tick === 0 ? 'sa-chart-baseline' : 'sa-chart-grid'}
              />
              <text x={pad.left - 10} y={y} className="sa-chart-axis-label" textAnchor="end" dominantBaseline="middle">
                {formatAxis(maxValue * tick)}
              </text>
            </g>
          )
        })}
        <path d={areaPath} className="sa-chart-area" />
        <path d={linePath} className="sa-chart-line" />
        {points.length <= 31 &&
          coords.map((point, index) => (
            <circle key={points[index].id} cx={point.x} cy={point.y} r="2.4" className="sa-chart-point" />
          ))}
        {labelIndices.map((index) => (
          <text
            key={points[index].id}
            x={coords[index].x}
            y={height - 9}
            className="sa-chart-axis-label"
            textAnchor="middle"
          >
            {points[index].label}
          </text>
        ))}
      </svg>

      <details className="sa-chart-details">
        <summary>Lihat data grafik</summary>
        <div className="sa-table-wrap sa-chart-table-wrap">
          <table className="sa-table sa-table-compact">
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
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
