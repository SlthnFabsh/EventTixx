import { apiClient, type ApiResponse } from '../../../api/client'
import { cn } from '../../../lib/cn'

export type PageResult<T> = {
  items: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export type AdminDashboard = {
  totalRevenue: number
  orderCounts: Record<string, number>
  ticketsSold: number
  topEvents: { eventId: string; title: string; ticketsSold: number }[]
  revenueTrend: { date: string; revenue: number; orders: number }[]
}

export type ManagedUser = {
  id: string
  name: string
  email: string
  phone: string | null
  role: string
  status: string
  createdAt: string
}

export type RolePermission = { permission: { code: string; description: string | null } }
export type ManagedRole = {
  id: number
  name: string
  description: string | null
  permissions: RolePermission[]
  _count: { users: number }
}
export type Permission = { id: number; code: string; description: string | null }

export type ManagedOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  event: { id: string; title: string }
  payments: { paymentType: string | null; status: string; grossAmount: number }[]
}

export type EmailLog = {
  id: string
  toEmail: string
  subject: string
  type: string
  status: string
  lastError: string | null
  createdAt: string
  order: { orderCode: string } | null
}

export type AuditLog = {
  id: string
  action: string
  entity: string
  entityId: string | null
  createdAt: string
  actor: { name: string; email: string } | null
}

export type ManagedEventStaff = {
  userId: string
  user: { id: string; name: string; email: string; status: string }
}

export type ManagedEvent = {
  id: string
  title: string
  slug: string
  city: string
  venueName: string
  venueAddress: string | null
  description: string | null
  posterUrl: string | null
  startAt: string
  endAt: string | null
  status: string
  reviewNote: string | null
  staff: ManagedEventStaff[]
}

export type GateOfficer = { id: string; name: string; email: string }

export type ManagedCategory = {
  id: string
  name: string
  price: number
  quota: number
  sold: number
  reserved: number
  isActive: boolean
  maxPerOrder: number
  saleStartAt: string | null
  saleEndAt: string | null
}

export type ManagedVoucher = {
  id: string
  code: string
  discountType: 'PERCENT' | 'FIXED'
  discountValue: number
  isActive: boolean
  eventId: string | null
  startAt: string
  endAt: string
}

export type GateEvent = {
  id: string
  title: string
  venueName: string
  startAt: string
  status: string
}

export type GateStats = { totalTickets: number; checkedIn: number; remaining: number }
export type ScanResult = {
  result: 'VALID' | 'ALREADY_USED' | 'INVALID' | 'WRONG_EVENT' | 'CANCELLED'
  ticketCode?: string
  categoryName?: string
  holderName?: string
  usedAt?: string
  previousOfficer?: string | null
}

export type AdminData = {
  dashboard: AdminDashboard | null
  users: PageResult<ManagedUser> | null
  roles: ManagedRole[] | null
  permissions: Permission[] | null
  orders: PageResult<ManagedOrder> | null
  emailLogs: PageResult<EmailLog> | null
  auditLogs: PageResult<AuditLog> | null
}

export type ManagerData = {
  events: ManagedEvent[] | null
  vouchers: PageResult<ManagedVoucher> | null
  categories: Record<string, ManagedCategory[]>
  gateOfficers: GateOfficer[] | null
}

export const getData = async <T,>(path: string): Promise<T> => {
  const response = await apiClient.get<ApiResponse<T>>(path)
  return response.data.data
}

export const MAX_POSTER_BYTES = 2 * 1024 * 1024
export const POSTER_ACCEPT = 'image/jpeg,image/png,image/webp'

export const validatePosterFile = (file: File) => {
  if (!POSTER_ACCEPT.split(',').includes(file.type)) {
    return 'Poster harus berupa gambar JPG, PNG, atau WebP.'
  }
  if (file.size > MAX_POSTER_BYTES) {
    return 'Ukuran poster maksimal 2 MB.'
  }
  return ''
}

export const uploadPoster = async (file: File) => {
  const formData = new FormData()
  formData.append('poster', file)
  const response = await apiClient.post<ApiResponse<{ url: string }>>('/manage/events/poster', formData)
  return response.data.data.url
}

export const getEventCategories = async (events: ManagedEvent[]) => {
  const entries = await Promise.all(events.map(async (event) => [
    event.id,
    await getData<ManagedCategory[]>(`/manage/events/${event.id}/categories`),
  ] as const))
  return Object.fromEntries(entries)
}

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export const toDateTimeLocal = (value: string) => {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export const roleLabels: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  EVENT_ORGANIZER: 'Event Organizer',
  GATE_OFFICER: 'Gate Officer',
  CUSTOMER: 'Customer',
}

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

export const statusPillClass = (status: string) =>
  cn(statusPillBase, statusTone[status.toLowerCase()] ?? 'bg-[#eef2f6] text-[#536274]')

export const wsPageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
export const wsHeadingClass =
  'flex scroll-mt-[130px] items-end justify-between gap-6 [@media(max-width:680px)]:block'
export const wsHeadingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
export const wsSecondaryHeadingClass =
  'mt-[6px] mb-1 text-[18px] font-semibold tracking-[-0.02em] text-brand-navy'
export const wsHeadingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
export const wsUserChipClass =
  'rounded-[6px] border border-line bg-white px-3 py-[6px] text-[11px] font-[450] text-secondary [@media(max-width:680px)]:mt-3 [@media(max-width:680px)]:inline-flex'

export const wsMetricsClass =
  'grid grid-cols-4 gap-[14px] [@media(max-width:900px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1'
export const wsMetricsCompactClass =
  'grid grid-cols-2 gap-[14px] [@media(max-width:680px)]:grid-cols-1'
export const wsMetricClass =
  'grid min-h-24 content-center gap-[6px] rounded-[8px] border border-line bg-white px-[18px] py-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:min-h-20 [&>span]:text-[11px] [&>span]:font-[450] [&>span]:text-subtle [&>small]:text-[11px] [&>small]:font-[450] [&>small]:text-subtle [&_strong]:text-[22px] [&_strong]:font-semibold [&_strong]:tracking-[-0.02em] [&_strong]:text-brand-navy'

export const wsPanelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
export const wsSectionHeadingClass =
  'mb-[18px] [&_h2]:mx-0 [&_h2]:my-1 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:text-[13px] [&_p]:font-normal [&_p]:leading-[1.5] [&_p]:text-subtle'
export const wsPricingCalloutClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4 [&_h2]:mx-0 [&_h2]:my-1 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-brand-navy [&_p]:mx-0 [&_p]:mt-1 [&_p]:mb-0 [&_p]:text-[13px] [&_p]:font-normal [&_p]:leading-[1.5] [&_p]:text-subtle'
export const wsRoleSelectClass =
  'grid min-w-[min(220px,100%)] gap-[6px] text-[11px] font-bold text-subtle [&_select]:mt-[6px] [&_select]:min-h-[42px] [&_select]:w-full [&_select]:rounded-[6px] [&_select]:border [&_select]:border-[#dce4ee] [&_select]:bg-white [&_select]:px-[11px] [&_select]:py-[9px] [&_select]:text-xs [&_select]:text-primary [&_select]:[font:inherit]'

const wsFormGridBase =
  'grid grid-cols-3 gap-[13px] rounded-[8px] bg-[#f6f8fb] [@media(max-width:680px)]:grid-cols-1 [&_label]:text-[11px] [&_label]:font-bold [&_input]:mt-[6px] [&_input]:min-h-[42px] [&_input]:w-full [&_input]:rounded-[6px] [&_input]:border [&_input]:border-[#dce4ee] [&_input]:bg-white [&_input]:px-[11px] [&_input]:py-[9px] [&_input]:text-xs [&_input]:text-primary [&_input]:[font:inherit] [&_select]:mt-[6px] [&_select]:min-h-[42px] [&_select]:w-full [&_select]:rounded-[6px] [&_select]:border [&_select]:border-[#dce4ee] [&_select]:bg-white [&_select]:px-[11px] [&_select]:py-[9px] [&_select]:text-xs [&_select]:text-primary [&_select]:[font:inherit] [&_textarea]:mt-[6px] [&_textarea]:min-h-[42px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-[6px] [&_textarea]:border [&_textarea]:border-[#dce4ee] [&_textarea]:bg-white [&_textarea]:px-[11px] [&_textarea]:py-[9px] [&_textarea]:text-xs [&_textarea]:text-primary [&_textarea]:[font:inherit] [&_input[type=file]]:min-h-11 [&_input[type=file]]:cursor-pointer [&_input[type=file]]:p-2 [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_textarea:focus-visible]:outline-3 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_button]:min-h-11'
export const wsFormGridClass = `${wsFormGridBase} mx-0 mt-0 mb-5 p-4 [@media(max-width:680px)]:p-3`
export const wsFormGridTightClass = `${wsFormGridBase} m-0 p-[14px]`
export const wsHintClass = 'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs text-[#345b7e]'
export const wsFieldWideClass = 'col-span-2 [@media(max-width:680px)]:col-auto'
export const wsPosterFieldClass =
  'col-span-full grid content-start gap-[6px] [&>small]:text-[10px] [&>small]:font-medium [&>small]:text-subtle'
export const wsPosterPreviewClass =
  'flex items-start gap-3 [&_img]:h-[160px] [&_img]:w-[120px] [&_img]:flex-none [&_img]:rounded-[6px] [&_img]:border [&_img]:border-[#dce4ee] [&_img]:bg-[#eef2f6] [&_img]:object-cover'
export const wsPosterEmptyClass = 'm-0 text-[11px] font-medium text-subtle'

export const wsTableWrapClass = 'w-full overflow-x-auto'
export const wsTableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px] [&_th]:border-b [&_th]:border-[#edf1f5] [&_th]:px-[10px] [&_th]:py-3 [&_th]:align-middle [&_th]:text-[10px] [&_th]:font-[750] [&_th]:whitespace-nowrap [&_th]:text-subtle [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[10px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td_small]:mt-1 [&_td_small]:block [&_td_small]:text-[10px] [&_td_small]:text-subtle'

export const wsListClass = 'grid'
export const wsListRowClass =
  'flex justify-between gap-[14px] border-b border-[#edf1f5] py-[13px] first:pt-0 last:border-b-0 last:pb-0 [&>div:first-child]:grid [&>div:first-child]:gap-1 [&_strong]:text-[11px] [&_strong]:text-primary [&_span]:text-[10px] [&_span]:text-secondary [&_small]:mt-1 [&_small]:block [&_small]:text-[10px] [&_small]:text-subtle'
export const wsRowActionsClass = 'flex flex-wrap items-center justify-end gap-2'
export const wsTwoColumnClass = 'grid grid-cols-2 items-start gap-[18px] [@media(max-width:680px)]:grid-cols-1'

export const wsPermissionGridClass =
  'mx-0 mt-4 mb-4 grid grid-cols-3 gap-[9px] [@media(max-width:900px)]:grid-cols-2 [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:p-3'
export const wsPermissionClass =
  'flex min-w-0 cursor-pointer gap-[9px] rounded-[6px] border border-line-light p-[11px] [&_input]:mt-px [&_input]:h-4 [&_input]:w-4 [&_input]:flex-none [&_input]:accent-brand-deep [&_span]:grid [&_span]:min-w-0 [&_span]:gap-1 [&_strong]:text-[10px] [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_small]:text-[10px] [&_small]:leading-[1.5] [&_small]:text-subtle'
export const wsRoleDescriptionClass = 'm-0 text-[10px] leading-[1.5] text-subtle'

const wsEventCardBase =
  'border-b border-[#edf1f5] py-[15px] first:pt-0 [&_h3]:mx-0 [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-brand-navy [&_p]:mx-0 [&_p]:mt-0 [&_p]:mb-1 [&_p]:text-[11px] [&_p]:text-secondary [&_small]:text-[10px] [&_small]:text-subtle'
export const wsEventCardClass = `flex items-center justify-between gap-4 ${wsEventCardBase} [@media(max-width:680px)]:flex-col [@media(max-width:680px)]:items-start [@media(max-width:680px)]:gap-2`
export const wsEventCardEditingClass = `block ${wsEventCardBase}`
export const wsEventBodyClass = 'flex min-w-0 items-start gap-3 [&>div]:min-w-0'
export const wsEventThumbClass =
  'h-14 w-14 flex-none rounded-[6px] border border-[#dce4ee] bg-[#eef2f6] object-cover'
export const wsEventActionsClass = 'mt-2 flex flex-wrap gap-2 [@media(max-width:900px)]:[&_button]:min-h-11'
export const wsEventSlugClass =
  'text-right text-[10px] text-subtle [overflow-wrap:anywhere] [@media(max-width:680px)]:text-left'
export const wsEventEditActionsClass =
  'col-span-full flex flex-wrap gap-2 [@media(max-width:900px)]:[&_button]:min-h-11'
export const wsStaffPanelClass =
  'mt-3 grid gap-3 rounded-[8px] border border-[#edf1f5] bg-[#f6f8fb] p-3'
export const wsStaffHeadingClass =
  'grid gap-[3px] [&_strong]:text-xs [&_strong]:text-brand-navy [&_small]:text-[10px] [&_small]:leading-[1.4] [&_small]:text-subtle'
export const wsStaffListClass = 'grid gap-2'
export const wsStaffRowClass =
  'flex items-center justify-between gap-3 rounded-[6px] border border-[#edf1f5] bg-white px-[10px] py-[9px] [&>div]:grid [&>div]:min-w-0 [&>div]:gap-[2px] [&_strong]:text-[11px] [&_strong]:text-brand-navy [&_small]:text-[10px] [&_small]:text-subtle [&_small]:[overflow-wrap:anywhere] [@media(max-width:900px)]:[&_button]:min-h-11'
export const wsStaffFormClass =
  'flex flex-wrap items-end gap-2 [&_label]:min-w-0 [&_label]:flex-[1_1_220px] [&_label]:text-[11px] [&_label]:font-bold [&_select]:mt-[6px] [&_select]:min-h-[42px] [&_select]:w-full [&_select]:rounded-[6px] [&_select]:border [&_select]:border-[#dce4ee] [&_select]:bg-white [&_select]:px-[11px] [&_select]:py-[9px] [&_select]:text-xs [&_select]:text-primary [&_select]:[font:inherit] [&_select:focus-visible]:outline-3 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[rgba(11,98,168,0.24)] [&_button]:min-h-11'
export const wsStaffActionsClass = 'flex flex-wrap gap-2 [@media(max-width:900px)]:[&_button]:min-h-11'
export const wsCategoryManagerClass = 'mt-[22px] border-t border-[#edf1f5] pt-5'
export const wsCategoryListClass = 'mb-4 grid gap-2'
export const wsCategoryRowClass =
  'grid grid-cols-[minmax(120px,1fr)_repeat(3,auto)] items-center gap-4 rounded-[6px] bg-[#f6f8fb] px-3 py-[11px] text-[10px] text-secondary [@media(max-width:680px)]:grid-cols-2 [@media(max-width:680px)]:gap-2 [&_strong]:text-[11px] [&_strong]:text-brand-navy'
export const wsCategoryNameClass =
  'grid min-w-0 gap-[2px] [&_small]:text-[10px] [&_small]:leading-[1.4] [&_small]:text-subtle'
export const wsCategoryActionsClass = 'flex flex-wrap items-center gap-2 [@media(max-width:900px)]:[&_button]:min-h-11'

export const wsGateLayoutClass =
  'grid grid-cols-[minmax(260px,0.9fr)_minmax(0,1.1fr)] gap-[18px] [@media(max-width:680px)]:grid-cols-1'
export const wsEventChoiceClass =
  'grid w-full cursor-pointer gap-[5px] rounded-[7px] border border-line-light bg-white p-[14px] text-left text-secondary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] [&:not(:first-child)]:mt-2 [&_strong]:text-xs [&_strong]:text-brand-navy [&_span]:text-[10px] [&_span]:text-subtle [&_small]:text-[10px] [&_small]:text-subtle'
export const wsEventChoiceSelectedClass =
  'border-brand-deep bg-[#f3f8fd] shadow-[0_0_0_2px_rgba(11,98,168,0.08)]'
export const wsGateStatsClass =
  'mt-[14px] grid grid-cols-3 gap-2 [&>div]:grid [&>div]:gap-1 [&>div]:rounded-[6px] [&>div]:bg-[#f5f8fb] [&>div]:p-[11px] [&_span]:text-[9px] [&_span]:text-subtle [&_strong]:text-[17px] [&_strong]:text-brand-navy'
export const wsScanPanelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4 [&_h2]:mx-0 [&_h2]:my-1 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-brand-navy [&>p]:mx-0 [&>p]:mt-0 [&>p]:mb-[18px] [&>p]:text-[13px] [&>p]:font-normal [&>p]:leading-[1.5] [&>p]:text-subtle'
export const wsScanFormClass =
  'grid gap-2 [&_label]:text-[11px] [&_label]:font-bold [&_label]:text-primary [&_input]:mt-0 [&_input]:min-h-[50px] [&_input]:w-full [&_input]:rounded-[6px] [&_input]:border [&_input]:border-[#dce4ee] [&_input]:bg-white [&_input]:px-[11px] [&_input]:py-[9px] [&_input]:text-[17px] [&_input]:font-bold [&_input]:tracking-[0.08em] [&_input]:text-primary [&_input:focus-visible]:outline-3 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[rgba(11,98,168,0.24)]'
export const wsScanResultClass =
  'mt-4 grid gap-[7px] rounded-[7px] border border-transparent p-[14px] text-xs [&_strong]:text-sm [&_span]:text-[11px]'
export const wsScanResultValidClass = 'border-[#b7dfc9] bg-[#effaf4] text-[#1b7048]'
export const wsScanResultErrorClass = 'border-[#f0caca] bg-[#fff3f3] text-[#9c3438]'
export const wsEmptyPanelClass =
  'rounded-[8px] border border-line bg-white p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4 [&_h2]:mx-0 [&_h2]:mt-0 [&_h2]:mb-[7px] [&_h2]:text-[18px] [&_h2]:font-bold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:text-xs [&_p]:text-subtle'
