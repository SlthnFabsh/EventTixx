import type { ReactNode } from 'react'
import {
  eoButtonSecondary,
  eoDetailGridClass,
  eoDetailItemClass,
  eoEmptyClass,
  eoErrorBoxClass,
  eoHeadingClass,
  eoHeadingTextClass,
  eoHeadingTitleClass,
  eoLoadingClass,
} from './ui'

export function OrganizerPageHeader({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <header className={eoHeadingClass}>
      <div>
        <h1 className={eoHeadingTitleClass}>{title}</h1>
        <p className={eoHeadingTextClass}>{description}</p>
      </div>
      {action}
    </header>
  )
}

export function OrganizerPanelLoading({ message }: { message: string }) {
  return (
    <div className={eoLoadingClass} role="status" aria-live="polite">
      <svg className="h-4 w-4 flex-none animate-spin text-brand-deep motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.2" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {message}
    </div>
  )
}

export function OrganizerErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className={eoErrorBoxClass} role="alert">
      <span>{message}</span>
      <button
        type="button"
        className={`${eoButtonSecondary} whitespace-nowrap [@media(max-width:680px)]:w-full`}
        onClick={onRetry}
      >
        Coba lagi
      </button>
    </div>
  )
}

export function OrganizerEmptyState({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className={eoEmptyClass}>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

export function OrganizerDetailGrid({ children }: { children: ReactNode }) {
  return <div className={eoDetailGridClass}>{children}</div>
}

export function OrganizerDetailItem({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className={eoDetailItemClass}>
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  )
}
