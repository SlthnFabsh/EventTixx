ALTER TABLE "event_activations"
ADD COLUMN IF NOT EXISTS "gatePaidAmount" INTEGER NOT NULL DEFAULT 0;

UPDATE "event_activations" AS activation
SET "gatePaidAmount" = LEAST(
  activation."paidAmount"::BIGINT,
  COALESCE(
    (
      SELECT SUM(payment."gateActivationFee" + payment."additionalGateFee")
      FROM "event_activation_payments" AS payment
      WHERE payment."eventId" = activation."eventId"
        AND payment."status" = 'PAID'
    ),
    (
      SELECT setting."gateActivationFee"
        + GREATEST(event."gateAccountCount" - setting."freeGateAccounts", 0)::BIGINT * setting."additionalGateFee"
      FROM "events" AS event
      CROSS JOIN "event_activation_settings" AS setting
      WHERE event."id" = activation."eventId"
        AND setting."id" = 1
    ),
    0::BIGINT
  )
)::INTEGER;
