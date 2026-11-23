import { TaxBasis } from '@prisma/client';
import { AppError } from '../../utils/app-error.js';

export const DEFAULT_CHECKOUT_PRICING = {
    serviceFeeRateBps: 250,
    localTaxRateBps: 1000,
    taxBasis: TaxBasis.TICKET_SUBTOTAL,
    protectionEnabled: false,
    protectionAmount: 10000,
};

const percentageAmount = (amount, rateBps) => Math.floor((amount * rateBps) / 10_000);

export const calculateCheckoutPrice = ({
    subtotal,
    discountAmount,
    pointsDiscountAmount,
    ticketCount,
    protectionSelected = false,
    settings,
}) => {
    const discountedSubtotal = Math.max(0, subtotal - discountAmount - pointsDiscountAmount);
    const serviceFeeAmount = percentageAmount(subtotal, settings.serviceFeeRateBps);
    const taxBase = settings.taxBasis === TaxBasis.TICKET_SUBTOTAL
        ? subtotal
        : settings.taxBasis === TaxBasis.AFTER_DISCOUNT
            ? discountedSubtotal
            : discountedSubtotal + serviceFeeAmount;
    const localTaxAmount = percentageAmount(taxBase, settings.localTaxRateBps);

    if (protectionSelected && !settings.protectionEnabled) {
        throw new AppError('PROTECTION_UNAVAILABLE', 'Proteksi tiket tidak tersedia untuk order ini', 400);
    }

    const protectionAmount = protectionSelected
        ? settings.protectionAmount * ticketCount
        : 0;
    const totalAmount = discountedSubtotal + serviceFeeAmount + localTaxAmount + protectionAmount;

    if (![serviceFeeAmount, localTaxAmount, protectionAmount, totalAmount].every(Number.isSafeInteger)) {
        throw new AppError('ORDER_AMOUNT_TOO_LARGE', 'Total order melebihi batas yang didukung', 400);
    }

    return {
        serviceFeeAmount,
        localTaxAmount,
        protectionAmount,
        totalAmount,
        taxBasis: settings.taxBasis,
    };
};
