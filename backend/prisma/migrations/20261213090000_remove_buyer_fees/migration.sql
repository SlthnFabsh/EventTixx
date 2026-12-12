-- Pembeli tidak dikenakan service fee, pajak lokal, atau proteksi tiket.
-- Nilai dipertahankan 0 agar GET /checkout/pricing tidak lagi mengiklankan biaya.
UPDATE "checkout_pricing_settings"
SET "serviceFeeRateBps" = 0,
    "localTaxRateBps" = 0,
    "protectionEnabled" = false,
    "protectionAmount" = 0
WHERE "id" = 1;
