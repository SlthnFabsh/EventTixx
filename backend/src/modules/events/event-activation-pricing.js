import { AppError } from '../../utils/app-error.js';

export const calculateActivationPrice = ({ categories, gateAccountCount, packages, settings }) => {
    const activeCategories = categories.filter((category) => category.isActive);
    if (activeCategories.length === 0) {
        throw new AppError('ACTIVE_CATEGORY_REQUIRED', 'Tambahkan minimal satu kategori tiket aktif sebelum menghitung biaya aktivasi', 400);
    }
    if (!Number.isInteger(gateAccountCount) || gateAccountCount < 0) {
        throw new AppError('INVALID_GATE_ACCOUNT_COUNT', 'Jumlah akun Gate tidak valid', 400);
    }
    const ticketQuota = activeCategories.reduce((total, category) => total + category.quota, 0);
    if (!Number.isSafeInteger(ticketQuota)) {
        throw new AppError('ACTIVATION_QUOTA_LIMIT', 'Total kuota tiket tidak dapat dihitung. Hubungi Super Admin.', 400);
    }
    const ticketPackage = packages
        .slice()
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .find((item) => ticketQuota >= item.minQuota && ticketQuota <= item.maxQuota);
    if (!ticketPackage) {
        throw new AppError('ACTIVATION_QUOTA_LIMIT', 'Total kuota di atas 10.000 tiket. Hubungi Super Admin untuk biaya aktivasi.', 400);
    }
    const additionalAccounts = Math.max(0, gateAccountCount - settings.freeGateAccounts);
    const ticketFee = ticketPackage.price;
    const gateActivationFee = settings.gateActivationFee;
    const additionalGateFee = additionalAccounts * settings.additionalGateFee;
    const totalAmount = ticketFee + gateActivationFee + additionalGateFee;
    if (![ticketFee, gateActivationFee, additionalGateFee, totalAmount].every(Number.isSafeInteger)) {
        throw new AppError('ACTIVATION_AMOUNT_INVALID', 'Biaya aktivasi melebihi batas transaksi yang didukung', 400);
    }
    return {
        ticketQuota,
        categoryCount: activeCategories.length,
        gateAccountCount,
        ticketPackage: {
            id: ticketPackage.id,
            name: ticketPackage.name,
            minQuota: ticketPackage.minQuota,
            maxQuota: ticketPackage.maxQuota,
            price: ticketPackage.price,
        },
        ticketFee,
        gateActivationFee,
        freeGateAccounts: settings.freeGateAccounts,
        additionalGateAccountCount: additionalAccounts,
        additionalGateUnitFee: settings.additionalGateFee,
        additionalGateFee,
        totalAmount,
    };
};

export const getActivationDue = (totalAmount, paidAmount) => Math.max(0, totalAmount - paidAmount);
