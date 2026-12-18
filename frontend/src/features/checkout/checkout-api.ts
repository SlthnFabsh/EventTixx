import { apiClient, type ApiResponse } from '../../api/client'

export type CreateOrderInput = {
  eventId: string
  items: Array<{ ticketCategoryId: string; quantity: number }>
  attendees: Array<{
    ticketCategoryId: string
    fullName: string
    dateOfBirth: string
    gender: 'MALE' | 'FEMALE'
  }>
  voucherCode?: string
  pointsToUse: number
  buyer: { name?: string; email?: string; phone?: string }
}

export type TaxBasis = 'TICKET_SUBTOTAL' | 'AFTER_DISCOUNT' | 'AFTER_SERVICE_FEE'

export type CreatedOrder = {
  orderCode: string
  accessToken: string
  subtotal: number
  discountAmount: number
  pointsUsed: number
  serviceFeeAmount: number
  serviceFeeRateBps: number
  localTaxAmount: number
  localTaxRateBps: number
  taxBasis: TaxBasis
  protectionAmount: number
  totalAmount: number
  expiresAt: string
}

export type VoucherQuote = {
  voucherCode: string
  subtotal: number
  discountAmount: number
  totalAfterDiscount: number
}

export type CheckoutQuoteInput = {
  eventId: string
  items: Array<{ ticketCategoryId: string; quantity: number }>
  voucherCode?: string
  pointsToUse: number
}

export type CheckoutQuote = {
  subtotal: number
  discountAmount: number
  subtotalAfterVoucher: number
  pointBalance: number
  maxPointsAllowed: number
  pointsDiscountAmount: number
  totalAmount: number
  estimatedPointsEarned: number
  canRedeem: boolean
  cannotRedeemReason: string | null
}

export type SnapPayment = {
  midtransOrderId: string
  snapToken: string | null
  redirectUrl: string | null
}

export type OrderPaymentStatus = {
  orderCode: string
  orderStatus: string
  paymentStatus?: string
}

export type OrderTickets = {
  orderCode: string
  event: { title: string; venueName: string; startAt: string }
  tickets: Array<{
    ticketCode: string
    qrToken: string
    status: string
    category: string
  }>
}

export type ResendEmailResult = {
  sent: boolean
  attempts: number
}

export const validateVoucher = async (input: {
  eventId: string
  voucherCode: string
  items: Array<{ ticketCategoryId: string; quantity: number }>
}): Promise<VoucherQuote> => {
  const response = await apiClient.post<ApiResponse<VoucherQuote>>('/vouchers/validate', input)
  return response.data.data
}

export const quoteCheckout = async (input: CheckoutQuoteInput): Promise<CheckoutQuote> => {
  const response = await apiClient.post<ApiResponse<CheckoutQuote>>('/orders/quote', input)
  return response.data.data
}

export const createOrder = async (
  input: CreateOrderInput,
): Promise<CreatedOrder> => {
  const response = await apiClient.post<ApiResponse<CreatedOrder>>('/orders', input)
  return response.data.data
}

export const createSnapPayment = async (
  orderCode: string,
  accessToken: string,
): Promise<SnapPayment> => {
  const response = await apiClient.post<ApiResponse<SnapPayment>>(
    `/orders/${encodeURIComponent(orderCode)}/pay`,
    { accessToken },
  )
  return response.data.data
}

export const syncPaymentStatus = async (
  orderCode: string,
  accessToken: string,
): Promise<OrderPaymentStatus> => {
  const response = await apiClient.post<ApiResponse<OrderPaymentStatus>>(
    `/orders/${encodeURIComponent(orderCode)}/sync`,
    { accessToken },
  )
  return response.data.data
}

export const getTicketsByToken = async (
  accessToken: string,
): Promise<OrderTickets> => {
  const response = await apiClient.get<ApiResponse<OrderTickets>>(
    '/tickets/by-token',
    { params: { token: accessToken } },
  )
  return response.data.data
}

export const resendTicketEmail = async (
  orderCode: string,
  accessToken: string,
): Promise<ResendEmailResult> => {
  const response = await apiClient.post<ApiResponse<ResendEmailResult>>(
    `/orders/${encodeURIComponent(orderCode)}/resend-email`,
    { accessToken },
  )
  return response.data.data
}
