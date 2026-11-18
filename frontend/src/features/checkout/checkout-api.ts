import { apiClient, type ApiResponse } from '../../api/client'

export type CreateGuestOrderInput = {
  eventId: string
  items: Array<{ ticketCategoryId: string; quantity: number }>
  pointsToUse: 0
  buyer: { name: string; email: string; phone: string }
}

export type CreatedOrder = {
  orderCode: string
  accessToken: string
  subtotal: number
  discountAmount: number
  pointsUsed: number
  totalAmount: number
  expiresAt: string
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

export const createGuestOrder = async (
  input: CreateGuestOrderInput,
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
