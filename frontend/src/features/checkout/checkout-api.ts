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
  protectionSelected: boolean
  pointsToUse: 0
  buyer: { name?: string; email?: string; phone?: string }
}

export type TaxBasis = 'TICKET_SUBTOTAL' | 'AFTER_DISCOUNT' | 'AFTER_SERVICE_FEE'

export type CheckoutPricingSettings = {
  serviceFeeRateBps: number
  localTaxRateBps: number
  taxBasis: TaxBasis
  protectionEnabled: boolean
  protectionAmount: number
}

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

export const getCheckoutPricing = async (): Promise<CheckoutPricingSettings> => {
  const response = await apiClient.get<ApiResponse<CheckoutPricingSettings>>('/checkout/pricing')
  return response.data.data
}

export const validateVoucher = async (input: {
  eventId: string
  voucherCode: string
  items: Array<{ ticketCategoryId: string; quantity: number }>
}): Promise<VoucherQuote> => {
  const response = await apiClient.post<ApiResponse<VoucherQuote>>('/vouchers/validate', input)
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
