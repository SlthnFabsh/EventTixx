ALTER TABLE "event_activations"
ADD COLUMN "gatePaidAmount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "event_activations"
ADD CONSTRAINT "event_activations_gatePaidAmount_check" CHECK ("gatePaidAmount" >= 0);

UPDATE "event_activations" AS activation
SET "gatePaidAmount" = LEAST(
  activation."paidAmount",
  settings."gateActivationFee"
    + GREATEST(event."gateAccountCount" - settings."freeGateAccounts", 0) * settings."additionalGateFee"
),
    "updatedAt" = CURRENT_TIMESTAMP
FROM "events" AS event
CROSS JOIN "event_activation_settings" AS settings
WHERE activation."eventId" = event."id"
  AND settings."id" = 1;

UPDATE "commission_rules"
SET "rateBps" = 300,
    "name" = CASE
      WHEN "scope" = 'GLOBAL' AND "name" = 'Komisi platform 5%' THEN 'Komisi platform 3%'
      ELSE "name"
    END
WHERE "isActive" = TRUE;

UPDATE "events"
SET "commissionRateBps" = 300,
    "updatedAt" = CURRENT_TIMESTAMP;
