import type { ReactNode } from 'react'
import { statusLabel } from '../features/workspace/workspace-api'
import { cn } from '../lib/cn'

const statusTone: Record<string, string> = {
  active: 'bg-[#e6f5ee] text-[#1b7048]',
  paid: 'bg-[#e6f5ee] text-[#1b7048]',
  valid: 'bg-[#e6f5ee] text-[#1b7048]',
  sent: 'bg-[#e6f5ee] text-[#1b7048]',
  verified: 'bg-[#e6f5ee] text-[#1b7048]',
  completed: 'bg-[#e6f5ee] text-[#1b7048]',
  approved: 'bg-[#e6f5ee] text-[#1b7048]',
  published: 'bg-[#e6f5ee] text-[#1b7048]',
  settlement: 'bg-[#e6f5ee] text-[#1b7048]',
  pending: 'bg-[#fff4dc] text-[#8d5c08]',
  pending_review: 'bg-[#fff4dc] text-[#8d5c08]',
  queued: 'bg-[#fff4dc] text-[#8d5c08]',
  requested: 'bg-[#fff4dc] text-[#8d5c08]',
  under_review: 'bg-[#fff4dc] text-[#8d5c08]',
  processing: 'bg-[#fff4dc] text-[#8d5c08]',
  ongoing: 'bg-[#e8f0fe] text-[#1a4f8a]',
  refunded: 'bg-[#e8f0fe] text-[#1a4f8a]',
  denied: 'bg-[#ffeded] text-[#a63d42]',
  failed: 'bg-[#ffeded] text-[#a63d42]',
  rejected: 'bg-[#ffeded] text-[#a63d42]',
  suspended: 'bg-[#ffeded] text-[#a63d42]',
  expired: 'bg-[#ffeded] text-[#a63d42]',
  cancelled: 'bg-[#ffeded] text-[#a63d42]',
  invalid: 'bg-[#ffeded] text-[#a63d42]',
  wrong_event: 'bg-[#ffeded] text-[#a63d42]',
}

const statusPillBase =
  'inline-flex min-h-[23px] items-center rounded-full px-2 text-[9px] font-extrabold whitespace-nowrap'

export function WorkspacePage({ children }: { children: ReactNode }) {
  return <div className="grid gap-[22px] [@media(max-width:680px)]:gap-[15px]">{children}</div>
}

export function WorkspaceHeading({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string
  title: string
  description: string
  aside?: ReactNode
}) {
  return (
    <header className="flex scroll-mt-[130px] items-end justify-between gap-6 [@media(max-width:680px)]:block">
      <div>
        <span className="text-[11px] font-semibold tracking-[0.06em] text-brand-deep">{eyebrow}</span>
        <h1 className="mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy">
          {title}
        </h1>
        <p className="m-0 text-[13px] leading-[1.5] font-normal text-subtle">{description}</p>
      </div>
      {aside}
    </header>
  )
}

export function StatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        statusPillBase,
        statusTone[status.toLowerCase()] ?? 'bg-[#eef2f6] text-[#536274]',
        className,
      )}
    >
      {statusLabel(status)}
    </span>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-[10px] [&_label]:grid [&_label]:gap-[6px] [&_label]:text-[11px] [&_label]:font-bold [&_label]:text-subtle [&_input]:min-h-[34px] [&_input]:min-w-[160px] [&_input]:rounded-[6px] [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-[10px] [&_input]:text-xs [&_input]:text-ink [&_select]:min-h-[34px] [&_select]:min-w-[160px] [&_select]:rounded-[6px] [&_select]:border [&_select]:border-line [&_select]:bg-white [&_select]:px-[10px] [&_select]:text-xs [&_select]:text-ink [@media(max-width:680px)]:[&_label]:w-full [@media(max-width:680px)]:[&_input]:w-full [@media(max-width:680px)]:[&_input]:min-w-0 [@media(max-width:680px)]:[&_select]:w-full [@media(max-width:680px)]:[&_select]:min-w-0">
      {children}
    </div>
  )
}

export function Notice({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  if (!message) return null
  return (
    <div
      className={cn(
        'm-0 rounded-md px-[14px] py-3 text-xs',
        tone === 'error'
          ? 'border border-[#f1caca] bg-[#fff3f3] text-[#9c3438]'
          : 'border border-[#cce8d8] bg-[#effaf4] text-[#236942]',
      )}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {message}
    </div>
  )
}

export function DataState({
  loading,
  error,
  empty,
  emptyText,
  children,
}: {
  loading: boolean
  error: string
  empty?: boolean
  emptyText?: string
  children: ReactNode
}) {
  return (
    <>
      {loading && (
        <p className="m-0 rounded-md bg-[#edf5fd] px-[14px] py-3 text-xs text-[#345b7e]" role="status">
          Memuat data...
        </p>
      )}
      {error && (
        <div
          className="m-0 rounded-md border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]"
          role="alert"
        >
          {error}
        </div>
      )}
      {!loading && !error && empty && (
        <p className="m-0 text-xs text-subtle">{emptyText ?? 'Belum ada data.'}</p>
      )}
      {!loading && !error && !empty && children}
    </>
  )
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <div className="mb-4 grid grid-cols-3 gap-3 [@media(max-width:680px)]:grid-cols-1">{children}</div>
}

export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 rounded-sm border border-line-light p-3">
      <span className="text-[10px] font-bold tracking-[0.04em] text-subtle uppercase">{label}</span>
      <strong className="text-[13px] font-semibold text-ink [overflow-wrap:anywhere]">{children}</strong>
    </div>
  )
}
