import { eoButtonPrimary, eoButtonSecondary } from '../event-organizer/ui'

export const financePageActionClass = `${eoButtonSecondary} whitespace-nowrap [@media(max-width:760px)]:w-full`
export const financePagePrimaryActionClass = `${eoButtonPrimary} whitespace-nowrap [@media(max-width:760px)]:w-full`

export const financeToolbarClass =
  'flex flex-wrap items-center justify-between gap-3 px-5 py-4 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
export const financeSearchClass = 'relative max-w-[360px] flex-[1_1_260px] [@media(max-width:760px)]:max-w-none'
export const financeSearchIconClass =
  'pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle'
export const financeSearchInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white py-0 pr-3 pl-9 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
export const financeToolbarRightClass =
  'flex flex-wrap items-center gap-2 [@media(max-width:760px)]:w-full'
export const financeDateRangeClass =
  'flex flex-wrap items-center gap-2 [@media(max-width:760px)]:w-full [@media(max-width:760px)]:[&>input]:flex-1'
export const financeDateInputClass =
  'min-h-11 rounded-[8px] border border-[#d6e0ec] bg-white px-3 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
export const financeDateSeparatorClass = 'text-[11px] text-subtle'
export const financeFilterActionsClass =
  'flex flex-wrap items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:flex-1'

export const financePanelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
export const financeSpinnerClass =
  'h-4 w-4 flex-none animate-spin text-brand-deep motion-reduce:animate-none'
export const financeErrorWrapClass = 'px-5 py-4 [@media(max-width:760px)]:px-4'
export const financePaginationClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light px-5 py-[14px] text-[11px] text-subtle [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-start [@media(max-width:760px)]:px-4'

export const financeDetailHeadActionsClass =
  'flex flex-none items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:justify-between'
export const financeDetailSectionClass = 'grid gap-4 border-t border-line-light pt-4'
export const financeDetailSectionTitleClass =
  'm-0 text-[13px] font-[650] tracking-[-0.01em] text-brand-navy'
export const financeDetailSectionDescClass = 'mb-0 mt-1 text-[11px] leading-[1.45] text-subtle'
export const financeNestedTableWrapClass =
  'overflow-x-auto rounded-[8px] border border-line-light [@media(max-width:760px)]:hidden'
export const financeNestedCardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3'

export const financeScrollToPanel = (panel: HTMLElement | null) => {
  if (!panel) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}
