export const emBtnBase =
  'box-border inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border px-[14px] text-xs font-[650] no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
export const emBtnPrimary = `${emBtnBase} border-[#2877a8] bg-[#2877a8] text-white hover:border-[#1f658f] hover:bg-[#1f658f]`
export const emBtnOutline = `${emBtnBase} border-line bg-white text-brand-deep hover:border-[#cbd5e1] hover:bg-[#f1f5f9]`
export const emBtnQuiet = emBtnOutline
export const emBtnDanger = `${emBtnBase} border-[#a63d42] bg-white text-[#a63d42] hover:bg-[#fff3f3]`
export const emTextLink =
  'box-border inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border-0 bg-transparent px-[14px] text-xs font-[650] text-brand-deep no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'

export const emStatsBase = 'grid gap-[14px] [@media(max-width:680px)]:grid-cols-1'
export const emStatsFour = `${emStatsBase} grid-cols-4 [@media(max-width:1100px)]:grid-cols-2`
export const emStatsThree = `${emStatsBase} grid-cols-3 [@media(max-width:1100px)]:grid-cols-3`
export const emStatsFive = `${emStatsBase} grid-cols-5 [@media(max-width:1100px)]:grid-cols-2`
export const emStatClass =
  'grid min-h-[112px] min-w-0 content-center gap-[6px] rounded-[9px] border border-line bg-white px-[18px] py-4 [@media(max-width:680px)]:min-h-[96px] [&>span]:text-[11px] [&>span]:font-[650] [&>span]:text-subtle [&>strong]:text-[clamp(18px,2vw,24px)] [&>strong]:tracking-[-0.025em] [&>strong]:text-brand-navy [&>strong]:[overflow-wrap:anywhere] [&>small]:text-[10px] [&>small]:leading-[1.35] [&>small]:text-subtle'
export const emStatAccentClass = 'border-l-[3px] border-l-[#2877a8]'

export const emDashboardGridClass =
  'grid grid-cols-[minmax(0,1.55fr)_minmax(260px,0.75fr)] items-start gap-[14px] [@media(max-width:1100px)]:grid-cols-[minmax(0,1fr)_280px] [@media(max-width:900px)]:grid-cols-1'
export const emCardClass =
  'min-w-0 rounded-[10px] border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
export const emCardHeadClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [&_h2]:m-0 [&_h2]:text-[15px] [&_h2]:font-[650] [&_h2]:text-brand-navy [&_p]:mt-1 [&_p]:mb-0 [&_p]:text-xs [&_p]:leading-[1.45] [&_p]:text-subtle'

export const emSalesBodyClass =
  'grid min-h-[260px] grid-cols-[180px_minmax(0,1fr)] items-center gap-6 p-5 [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:justify-items-start'
export const emDonutClass =
  "relative grid aspect-square w-[180px] place-items-center rounded-full bg-[conic-gradient(#2877a8_0_62%,#b98230_62%_78%,#64748b_78%_90%,#ef8b6d_90%_100%)] after:absolute after:aspect-square after:w-[112px] after:rounded-full after:bg-white after:content-[''] [@media(max-width:680px)]:w-40 [@media(max-width:680px)]:after:w-[100px] [&>div]:z-[1] [&>div]:grid [&>div]:max-w-24 [&>div]:gap-1 [&>div]:text-center [&_span]:text-[9px] [&_span]:text-subtle [&_strong]:text-[13px] [&_strong]:leading-[1.25] [&_strong]:text-brand-navy"
export const emSalesLegendClass =
  'grid gap-3 [&>div]:grid [&>div]:min-h-8 [&>div]:grid-cols-[10px_minmax(0,1fr)_auto] [&>div]:items-center [&>div]:gap-2 [&>div]:text-[11px] [&>div]:text-secondary [&_strong]:text-[11px] [&_strong]:text-brand-navy'
export const emDotClass = 'h-2 w-2 rounded-full'

export const emUpcomingListClass = 'grid px-3 pt-[6px] pb-3'
export const emUpcomingRowClass =
  'grid min-h-[72px] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-[10px] border-b border-line-light p-2 text-inherit no-underline last:border-b-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [&_time]:grid [&_time]:h-11 [&_time]:w-11 [&_time]:place-items-center [&_time]:content-center [&_time]:rounded-[8px] [&_time]:bg-[#f1f5f9] [&_time]:text-brand-navy [&_time_strong]:text-sm [&_time_strong]:leading-none [&_time_span]:mt-[3px] [&_time_span]:text-[9px] [&_time_span]:uppercase [&_time_span]:text-subtle [&>div]:grid [&>div]:min-w-0 [&>div]:gap-[3px] [&>div_strong]:text-[11px] [&>div_strong]:text-brand-navy [&>div_strong]:[overflow-wrap:anywhere] [&>div_span]:text-[10px] [&>div_span]:text-subtle [&>div_span]:[overflow-wrap:anywhere]'
export const emEventGridClass =
  'grid grid-cols-5 gap-[10px] p-[14px] [@media(max-width:1100px)]:grid-cols-3 [@media(max-width:900px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
export const emEventCardClass =
  'grid min-h-[150px] min-w-0 content-start gap-2 rounded-[8px] border border-line-light p-3 text-inherit no-underline hover:border-[#b6c5d3] hover:bg-[#fbfcfd] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [@media(max-width:680px)]:min-h-[128px] [&_strong]:text-xs [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[10px] [&_span]:leading-[1.35] [&_span]:text-subtle [&_span]:[overflow-wrap:anywhere]'
export const emEventDateClass = 'text-[10px] font-bold uppercase text-brand-deep'
export const emEmptyClass = 'm-0 p-5 text-xs leading-[1.5] text-subtle'
export const emSimpleTableClass =
  'grid px-5 pt-2 pb-[14px] [@media(max-width:680px)]:px-3 [@media(max-width:680px)]:pt-2 [@media(max-width:680px)]:pb-3 [&>div]:grid [&>div]:min-h-[58px] [&>div]:grid-cols-[minmax(180px,1fr)_150px_120px_150px] [&>div]:items-center [&>div]:gap-3 [&>div]:border-b [&>div]:border-line-light [&>div]:text-[11px] [&>div]:text-secondary [&>div:last-child]:border-b-0 [&_span]:grid [&_span]:gap-[3px] [&_small]:text-[10px] [&_small]:text-subtle [&_time]:text-[10px] [&_time]:text-subtle [@media(max-width:680px)]:[&>div]:min-h-[76px] [@media(max-width:680px)]:[&>div]:grid-cols-[1fr_auto] [@media(max-width:680px)]:[&>div]:items-start [@media(max-width:680px)]:[&>div]:px-0 [@media(max-width:680px)]:[&>div]:py-[10px] [@media(max-width:680px)]:[&>time]:col-span-full [@media(max-width:680px)]:[&>span]:col-span-full'

export const emTabsClass =
  'inline-grid grid-flow-col gap-[3px] rounded-[8px] border border-line bg-[#f8fafc] p-[3px] [@media(max-width:680px)]:w-full [@media(max-width:680px)]:grid-cols-2 [&_button]:min-h-11 [&_button]:cursor-pointer [&_button]:border-0 [&_button]:rounded-[6px] [&_button]:bg-transparent [&_button]:px-3 [&_button]:text-[11px] [&_button]:font-[650] [&_button]:text-secondary'
export const emTabsActiveClass = 'bg-white text-brand-deep shadow-[0_1px_2px_rgba(15,23,42,0.08)]'

export const emFiltersClass =
  'flex flex-wrap items-end gap-3 border-b border-line-light bg-[#fbfcfd] px-5 py-[14px] [&_label]:grid [&_label]:min-w-[150px] [&_label]:gap-[6px] [&_label]:text-[11px] [&_label]:font-[650] [&_label]:text-subtle [&_input]:box-border [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:text-ink [&_input]:[font:inherit] [&_select]:box-border [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-[7px] [&_select]:border [&_select]:border-line [&_select]:bg-white [&_select]:px-[10px] [&_select]:py-2 [&_select]:text-ink [&_select]:[font:inherit] [&_input:focus-visible]:border-[#2877a8] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_select:focus-visible]:border-[#2877a8] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [@media(max-width:680px)]:[&_label]:w-full [@media(max-width:680px)]:[&_label]:min-w-0'
export const emFormGridClass =
  'flex flex-wrap items-end gap-3 border-b-0 border-line-light bg-[#fbfcfd] px-5 py-[14px] [&_label]:grid [&_label]:flex-[1_1_220px] [&_label]:min-w-[150px] [&_label]:gap-[6px] [&_label]:text-[11px] [&_label]:font-[650] [&_label]:text-subtle [&_input]:box-border [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-[7px] [&_input]:border [&_input]:border-line [&_input]:bg-white [&_input]:px-[10px] [&_input]:py-2 [&_input]:text-ink [&_input]:[font:inherit] [&_select]:box-border [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-[7px] [&_select]:border [&_select]:border-line [&_select]:bg-white [&_select]:px-[10px] [&_select]:py-2 [&_select]:text-ink [&_select]:[font:inherit] [&_input:focus-visible]:border-[#2877a8] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_select:focus-visible]:border-[#2877a8] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [@media(max-width:680px)]:[&_label]:w-full [@media(max-width:680px)]:[&_label]:min-w-0'
export const emFilterGrowClass =
  'flex-[1_1_220px] [@media(max-width:680px)]:w-full [@media(max-width:680px)]:min-w-0'
export const emFilterActionsClass =
  'flex gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:[&>button]:flex-[1_1_140px]'

export const emTableWrapClass =
  'w-full max-w-full overflow-x-auto [@media(max-width:680px)]:overflow-visible'
export const emTableClass =
  'w-full border-collapse [&_th]:border-b [&_th]:border-line-light [&_th]:px-[14px] [&_th]:py-3 [&_th]:text-left [&_th]:align-middle [&_th]:text-[10px] [&_th]:font-bold [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th]:[overflow-wrap:anywhere] [&_td]:border-b [&_td]:border-line-light [&_td]:px-[14px] [&_td]:py-3 [&_td]:text-left [&_td]:align-middle [&_td]:text-xs [&_td]:text-secondary [&_td]:[overflow-wrap:anywhere] [&_td_strong]:text-xs [&_td_strong]:text-brand-navy [&_td_small]:mt-[3px] [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle [@media(max-width:680px)]:block [@media(max-width:680px)]:[&_thead]:hidden [@media(max-width:680px)]:[&_tbody]:grid [@media(max-width:680px)]:[&_tbody]:gap-[10px] [@media(max-width:680px)]:[&_tbody]:p-3 [@media(max-width:680px)]:[&_tr]:block [@media(max-width:680px)]:[&_tr]:w-full [@media(max-width:680px)]:[&_tr]:rounded-[8px] [@media(max-width:680px)]:[&_tr]:border [@media(max-width:680px)]:[&_tr]:border-line-light [@media(max-width:680px)]:[&_td]:box-border [@media(max-width:680px)]:[&_td]:grid [@media(max-width:680px)]:[&_td]:min-h-11 [@media(max-width:680px)]:[&_td]:w-full [@media(max-width:680px)]:[&_td]:grid-cols-[minmax(92px,0.7fr)_minmax(0,1.3fr)] [@media(max-width:680px)]:[&_td]:items-center [@media(max-width:680px)]:[&_td]:gap-[10px] [@media(max-width:680px)]:[&_td::before]:[content:attr(data-label)] [@media(max-width:680px)]:[&_td::before]:text-[10px] [@media(max-width:680px)]:[&_td::before]:font-bold [@media(max-width:680px)]:[&_td::before]:text-subtle'
export const emPaginationClass =
  'flex min-h-16 items-center justify-between gap-3 border-t border-line-light px-5 py-[10px] text-[11px] text-subtle [&>div]:flex [&>div]:gap-2 [@media(max-width:680px)]:w-full [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [@media(max-width:680px)]:[&>div]:w-full [@media(max-width:680px)]:[&_button]:flex-1'
export const emFinanceListClass =
  'grid px-5 pt-2 pb-4 [&>div]:flex [&>div]:min-h-[54px] [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [&>div]:border-b [&>div]:border-line-light [&>div]:text-xs [&>div]:text-secondary [&>div:last-child]:border-b-0 [&_strong]:text-brand-navy'
export const emGateListClass = 'grid gap-[10px] p-[14px]'
export const emGateEventClass =
  'flex items-center justify-between gap-3 [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-stretch [&>div]:grid [&>div]:min-w-0 [&>div]:gap-[3px] [&_strong]:text-xs [&_strong]:text-brand-navy [&_span]:text-[10px] [&_span]:text-subtle'
export const emGateOfficersClass =
  'grid gap-2 border-t border-line-light pt-2 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [@media(max-width:680px)]:[&>div]:flex-col [@media(max-width:680px)]:[&>div]:items-stretch [@media(max-width:680px)]:[&_button]:w-full [&>div>span]:grid [&>div>span]:min-w-0 [&>div>span]:gap-[3px] [&_strong]:text-xs [&_strong]:text-brand-navy [&_small]:text-[10px] [&_small]:text-subtle [&>p]:px-0 [&>p]:py-2'
