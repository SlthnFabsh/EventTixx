export type PageResult<T> = {
  items: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export type OrganizerStatus = 'PENDING' | 'VERIFIED' | 'SUSPENDED'
export type MemberRole = 'OWNER' | 'MANAGER' | 'FINANCE' | 'GATE'
export type BankAccountStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'
export type LedgerEntryType =
  | 'SALE' | 'COMMISSION' | 'GATEWAY_FEE' | 'REFUND'
  | 'COMMISSION_REVERSAL' | 'PAYOUT' | 'ADJUSTMENT'
export type PayoutStatus =
  | 'REQUESTED' | 'UNDER_REVIEW' | 'APPROVED' | 'PROCESSING'
  | 'PAID' | 'REJECTED' | 'FAILED'
export type RefundStatus =
  | 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

export type OrganizerMember = {
  userId: string
  memberRole: MemberRole
  createdAt: string
  user: { id: string; name: string; email: string; status: string }
}

export type BankAccount = {
  id: string
  organizerId: string
  bankCode: string
  bankName: string
  accountNumber: string
  accountHolderName: string
  status: BankAccountStatus
  isPrimary: boolean
  verifiedAt: string | null
  createdAt: string
  updatedAt: string
}

export type OrganizerDetail = {
  id: string
  name: string
  slug: string
  description: string | null
  logoUrl: string | null
  contactEmail: string | null
  contactPhone: string | null
  status: OrganizerStatus
  verifiedAt: string | null
  createdAt: string
  updatedAt: string
  members?: OrganizerMember[]
  bankAccounts?: BankAccount[]
}

export type LedgerEntry = {
  id: string
  entryType: LedgerEntryType
  amount: number
  description: string | null
  createdAt: string
  eventId: string | null
  orderId: string | null
  order: { orderCode: string } | null
}

export type PayoutSummary = {
  id: string
  payoutCode: string
  status: PayoutStatus
  grossSales: number
  commissionTotal: number
  gatewayFeeTotal: number
  refundTotal: number
  netAmount: number
  createdAt: string
  approvedAt: string | null
  processedAt: string | null
  providerRef: string | null
  notes: string | null
  event: { id: string; title: string; status: string; startAt?: string; endAt?: string | null }
  organizer?: { id: string; name: string; slug: string }
  bankAccount: {
    id?: string
    bankCode: string
    bankName: string
    accountNumber: string
    accountHolderName?: string
    status?: string
  }
  _count?: { allocations: number }
  requestedBy?: { id: string; name: string; email: string } | null
  approvedBy?: { id: string; name: string; email: string } | null
  allocations?: {
    id: string
    amount: number
    order: {
      id: string
      orderCode: string
      buyerName: string
      totalAmount: number
      organizerNetAmount: number | null
    }
  }[]
}

export type FinanceEvent = {
  id: string
  title: string
  status: string
  startAt: string
  endAt: string | null
  grossSales: number
  commissionTotal: number
  gatewayFeeTotal: number
  refundTotal: number
  balance: number
  activePayout: {
    id: string
    payoutCode: string
    status: PayoutStatus
    netAmount: number
    createdAt: string
  } | null
}

export type FinanceSummary = {
  organizer: { id: string; name: string; status: OrganizerStatus } | null
  balance: number
  totals: Partial<Record<LedgerEntryType, number>>
  entries: LedgerEntry[]
  event?: FinanceEvent
}

export type AdminOrganizer = OrganizerDetail & {
  verifiedBy?: { id: string; name: string } | null
  _count: { members?: number; events: number; bankAccounts?: number; orders?: number }
}

export type AdminEvent = {
  id: string
  title: string
  slug: string
  status: string
  city: string
  venueName: string
  startAt: string
  endAt: string | null
  submittedAt: string | null
  reviewedAt: string | null
  reviewNote: string | null
  commissionRateBps: number
  createdAt: string
  organizer: { id: string; name: string; slug: string }
  reviewedBy: { id: string; name: string } | null
  _count: { categories: number; orders: number }
}

export type AdminRefund = {
  id: string
  refundCode: string
  amount: number
  status: RefundStatus
  reason: string
  notes: string | null
  commissionReversalAmount: number
  createdAt: string
  processedAt: string | null
  order: {
    id: string
    orderCode: string
    buyerName: string
    buyerEmail: string
    totalAmount: number
    status: string
  }
  event: { id: string; title: string }
  organizer: { id: string; name: string }
  requestedBy?: { id: string; name: string; email: string } | null
  approvedBy?: { id: string; name: string; email: string } | null
  payment?: {
    id: string
    paymentType: string | null
    status: string
    grossAmount: number
    refundedAmount: number
  } | null
  ledgerEntries?: { id: string; entryType: LedgerEntryType; amount: number; description: string | null }[]
}

export type ManagedEventOption = {
  id: string
  title: string
  slug: string
  city: string
  venueName: string
  startAt: string
  status: string
  reviewNote: string | null
}
