import {
  wsAlertError,
  wsAlertSuccess,
  wsAlertWarning,
  wsButtonDanger,
  wsButtonPrimary,
  wsButtonSecondary,
} from '../events/shared'

export const eoPageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
export const eoHeadingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
export const eoHeadingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
export const eoHeadingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'

export const eoMetricsFiveClass =
  'grid grid-cols-5 gap-3 [@media(max-width:1024px)]:grid-cols-3 [@media(max-width:760px)]:grid-cols-2 [@media(max-width:760px)]:[&>article:last-child]:col-span-full'
export const eoMetricsTwoClass = 'grid grid-cols-2 gap-3 [@media(max-width:680px)]:grid-cols-1'
export const eoMetricClass =
  'grid min-h-[116px] min-w-0 content-center gap-[6px] rounded-[10px] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] [&>span]:text-[11px] [&>span]:font-medium [&>span]:text-subtle [&>strong]:text-[clamp(20px,2vw,26px)] [&>strong]:leading-[1.1] [&>strong]:font-[650] [&>strong]:tracking-[-0.025em] [&>strong]:text-brand-navy [&>strong]:[overflow-wrap:anywhere] [&>small]:text-[10px] [&>small]:leading-[1.35] [&>small]:text-subtle'

export const eoPanelClass =
  'min-w-0 scroll-mt-[126px] overflow-hidden rounded-[8px] border border-line bg-white p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
export const eoPanelHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch'
export const eoPanelTitleClass = 'm-0 text-[15px] font-[650] tracking-[-0.01em] text-brand-navy'
export const eoPanelDescClass = 'mb-0 mt-1 text-xs leading-[1.45] text-subtle'
export const eoPanelBodyClass = 'grid gap-4 px-5 py-5 [@media(max-width:760px)]:px-4'
export const eoLoadingClass =
  'flex items-center gap-2 px-5 py-8 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
export const eoEmptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'

export const eoAlertErrorClass = wsAlertError
export const eoAlertSuccessClass = wsAlertSuccess
export const eoAlertWarningClass = wsAlertWarning
export const eoErrorBoxClass =
  'flex flex-wrap items-center justify-between gap-[10px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]'
export const eoHintClass =
  'm-0 rounded-[6px] border border-line-light bg-[#f8fafc] px-[14px] py-3 text-xs leading-[1.5] text-subtle'
export const eoMessageClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'

export const eoButtonPrimary = wsButtonPrimary
export const eoButtonSecondary = wsButtonSecondary
export const eoButtonDanger = wsButtonDanger
export const eoDangerTextButtonClass =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border-0 bg-transparent px-0 text-xs font-semibold text-[#a63d42] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
export const eoTextLinkClass =
  'inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-xs font-semibold whitespace-nowrap text-brand-deep no-underline hover:bg-brand-light focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'

export const eoFormGridClass =
  'grid grid-cols-2 gap-x-4 gap-y-[14px] [@media(max-width:680px)]:grid-cols-1'
export const eoFieldWideClass = 'col-span-full [@media(max-width:680px)]:col-auto'
export const eoFormLabelClass = 'grid gap-[6px] text-xs font-semibold text-brand-navy'
export const eoFormInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white px-3 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:text-subtle'
export const eoFormTextareaClass =
  'min-h-[104px] w-full resize-y rounded-[8px] border border-[#d6e0ec] bg-white px-3 py-[10px] text-xs leading-[1.55] text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:bg-[#f1f5f9] disabled:text-subtle'
export const eoFormHintClass = 'm-0 text-[11px] leading-[1.5] font-normal text-subtle'
export const eoFormFooterClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-4'
export const eoFormActionsClass =
  'flex flex-wrap items-center gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>*]:flex-1'

export const eoTableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
export const eoTableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff] [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'
export const eoCellStrongClass = 'block text-xs font-semibold text-brand-navy'
export const eoCellSubClass = 'mt-[3px] block text-[10px] text-subtle'
export const eoCardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
export const eoCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
export const eoCardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle [&_span]:[overflow-wrap:anywhere]'
export const eoCardMetaClass = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-secondary'
export const eoCardFootClass =
  'flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-[10px] text-[11px] text-secondary'

export const eoDetailGridClass = 'grid grid-cols-3 gap-3 [@media(max-width:680px)]:grid-cols-1'
export const eoDetailItemClass =
  'grid gap-1 rounded-[8px] border border-line-light bg-[#f8fafc] p-3 [&>span]:text-[10px] [&>span]:font-bold [&>span]:tracking-[0.04em] [&>span]:text-subtle [&>span]:uppercase [&>strong]:text-[13px] [&>strong]:font-semibold [&>strong]:text-ink [&>strong]:[overflow-wrap:anywhere]'
