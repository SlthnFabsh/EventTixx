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
  hasTransferProof?: boolean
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
  heldBalance: number
  availableBalance: number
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
  heldBalance: number
  availableBalance: number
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

export type PaymentStatus =
  | 'PENDING' | 'SETTLEMENT' | 'DENIED' | 'EXPIRED'
  | 'CANCELLED' | 'FAILED' | 'REFUNDED'

export type AdminDashboard = {
  totalRevenue: number
  orderCounts: Record<string, number>
  totalOrders: number
  ticketsSold: number
  totalEvents: number
  totalCustomers: number
  pendingEvents: number
  pendingPayouts: number
  pendingRefunds: number
  recentOrders: {
    id: string
    orderCode: string
    buyerName: string
    buyerEmail: string
    totalAmount: number
    status: string
    createdAt: string
    paidAt: string | null
    event: { id: string; title: string }
    payments: {
      status: PaymentStatus
      paymentType: string | null
      provider: string
      grossAmount: number
    }[]
  }[]
  topEvents: { eventId: string; title: string; ticketsSold: number }[]
  revenueTrend: { date: string; revenue: number; orders: number }[]
}

export type AdminPayoutSummary = {
  heldAmount: number
  heldCount: number
  pendingAmount: number
  pendingCount: number
}

export type AdminUser = {
  id: string
  name: string
  email: string
  phone: string | null
  status: string
  pointBalance: number
  emailVerifiedAt: string | null
  createdAt: string
  role: string
}

export type AdminOrder = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  totalAmount: number
  status: string
  createdAt: string
  paidAt: string | null
  event: { id: string; title: string }
  payments: {
    paymentType: string | null
    status: PaymentStatus
    grossAmount: number
  }[]
}

export type AdminOrderDetail = {
  id: string
  orderCode: string
  buyerName: string
  buyerEmail: string
  buyerPhone: string | null
  status: string
  subtotal: number
  discountAmount: number
  serviceFeeAmount: number
  localTaxAmount: number
  protectionAmount: number
  totalAmount: number
  commissionAmount: number
  gatewayFeeAmount: number
  organizerNetAmount: number
  refundedAmount: number
  pointsUsed: number
  pointsEarned: number
  createdAt: string
  paidAt: string | null
  expiresAt: string | null
  event: { id: string; title: string; venueName: string; startAt: string }
  user: { id: string; name: string; email: string } | null
  items: {
    id: string
    quantity: number
    unitPrice: number
    subtotal: number
    ticketCategory: { name: string }
  }[]
  payments: {
    id: string
    midtransOrderId: string
    transactionId: string | null
    paymentType: string | null
    provider: string
    status: PaymentStatus
    grossAmount: number
    refundedAmount: number
    paidAt: string | null
    createdAt: string
  }[]
  tickets: {
    ticketCode: string
    holderName: string
    status: string
    usedAt: string | null
    createdAt: string
    ticketCategory: { name: string }
  }[]
  emailLogs: {
    id: string
    toEmail: string
    subject: string
    status: string
    createdAt: string
  }[]
}

export type AdminPayment = {
  id: string
  orderId: string
  midtransOrderId: string
  transactionId: string | null
  paymentType: string | null
  fraudStatus: string | null
  status: PaymentStatus
  grossAmount: number
  provider: string
  refundedAmount: number
  paidAt: string | null
  createdAt: string
  updatedAt: string
  order: {
    id: string
    orderCode: string
    buyerName: string
    buyerEmail: string
    totalAmount: number
    status: string
    event: { id: string; title: string }
  }
  _count: { refunds: number }
}

export type AdminPaymentList = PageResult<AdminPayment> & {
  summary: {
    totalPayments: number
    totalGrossAmount: number
    settledAmount: number
    refundedAmount: number
    statusCounts: Record<PaymentStatus, number>
    statusAmounts: Record<PaymentStatus, number>
  }
}

export type AdminReportRow = {
  eventId: string
  title: string
  status: string
  startAt: string
  organizerName: string
  orders: number
  ticketsSold: number
  grossRevenue: number
  serviceFeeAmount: number
  localTaxAmount: number
  commissionAmount: number
  gatewayFeeAmount: number
  organizerNetAmount: number
  refundedOrderAmount: number
}

export type AdminReport = {
  range: { from: string | null; to: string | null; eventId: string | null }
  summary: {
    paidOrders: number
    ticketsSold: number
    grossRevenue: number
    subtotal: number
    discountAmount: number
    serviceFeeAmount: number
    localTaxAmount: number
    protectionAmount: number
    commissionAmount: number
    gatewayFeeAmount: number
    organizerNetAmount: number
    refundedOrderAmount: number
    platformRevenue: number
  }
  refunds: {
    totalAmount: number
    completedAmount: number
    pendingCount: number
    totalCount: number
    byStatus: Record<RefundStatus, { count: number; amount: number }>
  }
  payouts: {
    totalNetAmount: number
    paidAmount: number
    pendingAmount: number
    pendingCount: number
    totalCount: number
    byStatus: Record<PayoutStatus, { count: number; amount: number }>
  }
  events: AdminReportRow[]
  dailyTrend: {
    date: string
    revenue: number
    orders: number
    commissionAmount: number
    serviceFeeAmount: number
  }[]
}

export type AdminRole = {
  id: number
  name: string
  description: string | null
  permissions: { permission: { code: string; description: string | null } }[]
  _count: { users: number }
}

export type AdminPermission = {
  id: number
  code: string
  description: string | null
}

export type AdminAuditLog = {
  id: string
  action: string
  entity: string
  entityId: string | null
  metadata?: unknown
  createdAt: string
  actor: { id?: string; name: string; email: string } | null
}

export type CheckoutPricing = {
  id: number
  serviceFeeRateBps: number
  localTaxRateBps: number
  taxBasis: 'TICKET_SUBTOTAL' | 'AFTER_DISCOUNT' | 'AFTER_SERVICE_FEE' | string
  protectionEnabled: boolean
  protectionAmount: number
  updatedAt?: string
}

export type CommissionRule = {
  id: string
  name: string
  scope: 'GLOBAL' | 'ORGANIZER' | 'EVENT'
  rateBps: number
  effectiveFrom: string
  effectiveTo: string | null
  isActive: boolean
  createdAt: string
  organizer: { id: string; name: string } | null
  event: { id: string; title: string } | null
}

export type SystemInfo = {
  application: {
    name: string
    version: string
    environment: string
    timezone: string
    apiPrefix: string
    appUrl: string
  }
  database: { provider: string; status: string }
  paymentGateway: {
    provider: string
    environment: 'production' | 'sandbox'
    configured: boolean
    serverKeyConfigured: boolean
    clientKeyConfigured: boolean
    webhookPath: string
  }
  email: {
    configured: boolean
    from: string
    host: string | null
    port: number
  }
  counts: { users: number; events: number; orders: number; payments: number }
}
