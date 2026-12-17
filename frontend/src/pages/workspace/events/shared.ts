const wsButtonBase =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border px-[14px] text-xs font-[650] no-underline transition-[background-color,border-color,color] duration-150 hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
export const wsButtonPrimary = `${wsButtonBase} border-[#2877a8] bg-[#2877a8] text-white hover:border-[#1f658f] hover:bg-[#1f658f]`
export const wsButtonSecondary = `${wsButtonBase} border-line bg-white text-secondary hover:border-[#cbd5e1] hover:bg-[#f1f5f9]`
export const wsButtonDanger = `${wsButtonBase} border-[#a63d42] bg-[#a63d42] text-white hover:border-[#8c3036] hover:bg-[#8c3036]`

export const wsTextButton =
  'cursor-pointer border-0 bg-transparent px-1 py-[7px] text-[11px] font-[750] text-brand-deep hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
export const wsDangerTextButton =
  'cursor-pointer border-0 bg-[#a63d42] px-1 py-[7px] text-[11px] font-[750] text-white hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'

export const wsAlertError =
  'm-0 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438]'
export const wsAlertSuccess =
  'm-0 rounded-[6px] border border-[#cce8d8] bg-[#effaf4] px-[14px] py-3 text-xs text-[#236942]'
export const wsAlertWarning =
  'm-0 rounded-[6px] border border-[#f0dfb8] bg-[#fff8e8] px-[14px] py-3 text-xs text-[#8d5c08]'
export const wsMessage = 'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
export const wsEmpty = 'm-0 text-xs text-subtle'

export const eventsFormGridClass =
  'grid grid-cols-2 gap-x-4 gap-y-[14px] [&_label]:grid [&_label]:gap-[6px] [&_label]:text-[11px] [&_label]:font-[650] [&_label]:text-brand-navy [&_input]:min-h-11 [&_input]:w-full [&_input]:rounded-[8px] [&_input]:border [&_input]:border-[#d6e0ec] [&_input]:bg-white [&_input]:px-3 [&_input]:py-[10px] [&_input]:text-xs [&_input]:font-normal [&_input]:text-primary [&_input]:[font:inherit] [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-[8px] [&_select]:border [&_select]:border-[#d6e0ec] [&_select]:bg-white [&_select]:px-3 [&_select]:py-[10px] [&_select]:text-xs [&_select]:font-normal [&_select]:text-primary [&_select]:[font:inherit] [&_textarea]:min-h-[84px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[8px] [&_textarea]:border [&_textarea]:border-[#d6e0ec] [&_textarea]:bg-white [&_textarea]:px-3 [&_textarea]:py-[10px] [&_textarea]:text-xs [&_textarea]:font-normal [&_textarea]:text-primary [&_textarea]:[font:inherit] [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_textarea:focus-visible]:outline-3 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_input:disabled]:cursor-not-allowed [&_input:disabled]:bg-[#f1f5f9] [&_input:disabled]:text-subtle [&_select:disabled]:cursor-not-allowed [&_select:disabled]:bg-[#f1f5f9] [&_select:disabled]:text-subtle [&_textarea:disabled]:cursor-not-allowed [&_textarea:disabled]:bg-[#f1f5f9] [&_textarea:disabled]:text-subtle [@media(max-width:760px)]:grid-cols-1'
export const eventsFieldFullClass = 'col-span-full [@media(max-width:760px)]:col-auto'
export const eventsFieldHintClass = 'm-0 text-[11px] leading-[1.5] font-normal text-subtle'
export const eventsStepBodyClass = 'grid gap-4'
export const eventsStepIntroClass =
  '[&_h3]:m-0 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-[650] [&_h3]:text-brand-navy [&_p]:m-0 [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
export const eventsStepIntroRowClass =
  'flex flex-wrap items-start justify-between gap-3 [&>div]:min-w-0 [&>div]:flex-[1_1_280px] [@media(max-width:760px)]:[&>button]:w-full'
export const eventsSubformClass =
  'grid gap-[14px] rounded-[10px] border border-line-light bg-[#f8fafc] p-4'
export const eventsSubformHeadClass = 'flex items-center justify-between gap-3'
export const eventsSubformActionsClass = 'flex justify-start'
export const eventsListClass = 'grid gap-[10px]'
export const eventsRowClass =
  'flex items-start justify-between gap-3 rounded-[8px] border border-line-light bg-white px-[14px] py-3 [@media(max-width:760px)]:flex-col'
export const eventsRowMainClass =
  'grid min-w-0 gap-[3px] [&_strong]:text-xs [&_strong]:font-[650] [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-secondary [&_small]:text-[10px] [&_small]:text-subtle'
export const eventsRowMetaClass =
  'flex flex-none flex-wrap items-center justify-end gap-2 [@media(max-width:760px)]:justify-start'
export const eventsRowActionsClass =
  'flex flex-wrap gap-1 [&_button]:min-h-9 [@media(max-width:760px)]:[&_button]:min-h-11'
export const eventsModalIntroClass =
  'mb-[14px] grid gap-[3px] rounded-[8px] bg-[#f6f8fb] px-[14px] py-3 [&_strong]:text-[13px] [&_strong]:font-[650] [&_strong]:text-brand-navy [&_span]:text-[11px] [&_span]:text-subtle'
export const eventsStaffListClass = 'mb-[14px] grid gap-2'
export const eventsStaffRowClass =
  'flex items-center justify-between gap-[10px] rounded-[8px] border border-line-light bg-white px-3 py-[10px] [&>div]:grid [&>div]:min-w-0 [&>div]:gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_small]:text-[10px] [&_small]:text-subtle [&_small]:[overflow-wrap:anywhere] [&_button]:min-h-9 [@media(max-width:760px)]:[&_button]:min-h-11'
export const eventsStaffFormClass =
  'flex flex-wrap items-end gap-2 [&_label]:grid [&_label]:flex-[1_1_200px] [&_label]:gap-[6px] [&_label]:text-[11px] [&_label]:font-[650] [&_label]:text-brand-navy [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-[8px] [&_select]:border [&_select]:border-[#d6e0ec] [&_select]:bg-white [&_select]:px-[10px] [&_select]:py-0 [&_select]:text-xs [&_select]:text-ink [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_button]:min-h-11 [@media(max-width:760px)]:[&_button]:w-full'
export const eventsConfirmActionsClass =
  'mt-[18px] flex justify-end gap-[10px] [&_button]:min-h-11 [@media(max-width:760px)]:flex-col-reverse [@media(max-width:760px)]:[&_button]:w-full'
export const wsStatusBase =
  'inline-flex min-h-[23px] items-center rounded-full px-2 text-[9px] font-extrabold whitespace-nowrap'
export const wsStatusActive = `${wsStatusBase} bg-[#e6f5ee] text-[#1b7048]`
export const wsStatusDraft = `${wsStatusBase} bg-[#eef2f6] text-[#536274]`
