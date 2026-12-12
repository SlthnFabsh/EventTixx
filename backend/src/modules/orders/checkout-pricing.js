import { TaxBasis } from '@prisma/client';
import { AppError } from '../../utils/app-error.js';

export const DEFAULT_CHECKOUT_PRICING = {
    serviceFeeRateBps: 0,
    localTaxRateBps: 0,
    taxBasis: TaxBasis.TICKET_SUBTOTAL,
    protectionEnabled: false,
    protectionAmount: 0,
};

export const calculateCheckoutPrice = ({
    subtotal,
    discountAmount,
    pointsDiscountAmount,
}) => {
    const totalAmount = Math.max(0, subtotal - discountAmount - pointsDiscountAmount);

    if (!Number.isSafeInteger(totalAmount)) {
        throw new AppError('ORDER_AMOUNT_TOO_LARGE', 'Total order melebihi batas yang didukung', 400);
    }

    return {
        serviceFeeAmount: 0,
        localTaxAmount: 0,
        protectionAmount: 0,
        totalAmount,
        taxBasis: TaxBasis.TICKET_SUBTOTAL,
    };
};
