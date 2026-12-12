export const computeRefundBaseAmount = (order) => Math.max(order.subtotal - order.discountAmount, 0);
export const computeCommissionReversal = (refundBaseAmount, baseAmount, commissionAmount) => {
    if (refundBaseAmount <= 0 || baseAmount <= 0 || commissionAmount <= 0) {
        return 0;
    }
    const ratio = Math.min(refundBaseAmount / baseAmount, 1);
    return Math.min(Math.floor(ratio * commissionAmount), commissionAmount);
};
