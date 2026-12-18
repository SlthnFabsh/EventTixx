export const FALLBACK_COMMISSION_RATE_BPS = 300;
export const computeCommissionAmount = (baseAmount, rateBps) => {
    if (!Number.isFinite(baseAmount) || !Number.isFinite(rateBps)) {
        throw new TypeError('Nominal dasar dan tarif komisi harus berupa angka');
    }
    if (baseAmount <= 0 || rateBps <= 0)
        return 0;
    return Math.floor((baseAmount * rateBps) / 10000);
};
export const buildSettlement = ({ subtotal, discountAmount, rateBps, gatewayFeeAmount = 0, }) => {
    const saleBaseAmount = Math.max(subtotal - discountAmount, 0);
    const commissionBaseAmount = Math.max(subtotal, 0);
    const commissionAmount = computeCommissionAmount(commissionBaseAmount, rateBps);
    const organizerNetAmount = saleBaseAmount - commissionAmount - gatewayFeeAmount;
    return {
        saleBaseAmount,
        commissionBaseAmount,
        baseAmount: commissionBaseAmount,
        commissionAmount,
        gatewayFeeAmount,
        organizerNetAmount,
        rateBps,
    };
};
