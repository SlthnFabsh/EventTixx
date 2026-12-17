import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../lib/cn'

type ModalProps = {
  titleId: string
  title: string
  onClose: () => void
  children: ReactNode
  size?: 'default' | 'wide'
  footer?: ReactNode
}

export function Modal({ titleId, title, onClose, children, size = 'default', footer }: ModalProps) {
  const onCloseRef = useRef(onClose)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-[rgba(15,23,42,0.55)] p-5 [@media(max-width:600px)]:p-3"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current()
      }}
    >
      <div
        className={cn(
          'flex max-h-[calc(100vh-40px)] w-full flex-col rounded-lg bg-white shadow-[0_24px_64px_rgba(15,23,42,0.28)] animate-[authFadeIn_.2s_ease-out] [@media(max-width:600px)]:max-h-[calc(100dvh-24px)]',
          size === 'wide' ? 'max-w-[880px]' : 'max-w-[560px]',
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line-light px-[22px] pt-5 pb-[14px] [@media(max-width:600px)]:px-[18px]">
          <h2
            id={titleId}
            className="m-0 text-lg leading-[1.35] font-[650] tracking-[-0.01em] text-brand-navy"
          >
            {title}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="-mt-2 -mr-2 inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent p-0 text-secondary hover:bg-[#f1f5f9] hover:text-ink focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2"
            aria-label="Tutup"
            onClick={() => onCloseRef.current()}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 18 18 6M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto px-[22px] pt-[18px] pb-[22px] text-[13px] leading-[1.6] text-secondary [&>p]:mt-0 [&>p]:mb-[10px] [@media(max-width:600px)]:px-[18px]">
          {children}
        </div>
        {footer && (
          <div className="flex justify-end gap-[10px] rounded-b-lg border-t border-line-light bg-white px-[22px] py-[14px] [@media(max-width:600px)]:px-[18px] [@media(max-width:600px)]:py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
