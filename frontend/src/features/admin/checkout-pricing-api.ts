import { apiClient, type ApiResponse } from '../../api/client'
import type { CheckoutPricingSettings } from '../checkout/checkout-api'

export type UpdateCheckoutPricingInput = CheckoutPricingSettings

export const getAdminCheckoutPricing = async (): Promise<CheckoutPricingSettings> => {
  const response = await apiClient.get<ApiResponse<CheckoutPricingSettings>>('/admin/checkout-pricing')
  return response.data.data
}

export const updateAdminCheckoutPricing = async (
  settings: UpdateCheckoutPricingInput,
): Promise<CheckoutPricingSettings> => {
  const response = await apiClient.patch<ApiResponse<CheckoutPricingSettings>>(
    '/admin/checkout-pricing',
    settings,
  )
  return response.data.data
}
