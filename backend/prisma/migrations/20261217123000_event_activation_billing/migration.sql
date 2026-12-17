CREATE TYPE "ActivationPaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "ActivationPaymentKind" AS ENUM ('INITIAL', 'QUOTA_CHANGE');
CREATE TYPE "QuotaChangeStatus" AS ENUM ('PAYMENT_PENDING', 'APPLIED', 'CANCELLED');

ALTER TABLE "events" ADD COLUMN "gateAccountCount" INTEGER NOT NULL DEFAULT 0;
UPDATE "events" e
SET "gateAccountCount" = (
  SELECT COUNT(*)::INTEGER
  FROM "event_staff" s
  WHERE s."eventId" = e."id"
);

CREATE TABLE "event_activation_settings" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "gateActivationFee" INTEGER NOT NULL DEFAULT 150000,
  "freeGateAccounts" INTEGER NOT NULL DEFAULT 5,
  "additionalGateFee" INTEGER NOT NULL DEFAULT 25000,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "event_activation_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_activation_settings_singleton_check" CHECK ("id" = 1),
  CONSTRAINT "event_activation_settings_values_check" CHECK (
    "gateActivationFee" >= 0 AND
    "freeGateAccounts" >= 0 AND
    "additionalGateFee" >= 0
  )
);
INSERT INTO "event_activation_settings" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP);

CREATE TABLE "event_pricing_packages" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "minQuota" INTEGER NOT NULL,
  "maxQuota" INTEGER NOT NULL,
  "price" INTEGER NOT NULL,
  "sortOrder" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "event_pricing_packages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_pricing_packages_quota_range_check" CHECK ("minQuota" > 0 AND "maxQuota" >= "minQuota"),
  CONSTRAINT "event_pricing_packages_price_check" CHECK ("price" >= 0)
);
CREATE UNIQUE INDEX "event_pricing_packages_minQuota_key" ON "event_pricing_packages"("minQuota");
CREATE INDEX "event_pricing_packages_sortOrder_idx" ON "event_pricing_packages"("sortOrder");
INSERT INTO "event_pricing_packages" ("id", "name", "minQuota", "maxQuota", "price", "sortOrder", "updatedAt") VALUES
  ('event-package-1-100', '1–100 tiket', 1, 100, 75000, 1, CURRENT_TIMESTAMP),
  ('event-package-101-500', '101–500 tiket', 101, 500, 150000, 2, CURRENT_TIMESTAMP),
  ('event-package-501-1000', '501–1.000 tiket', 501, 1000, 250000, 3, CURRENT_TIMESTAMP),
  ('event-package-1001-3000', '1.001–3.000 tiket', 1001, 3000, 450000, 4, CURRENT_TIMESTAMP),
  ('event-package-3001-5000', '3.001–5.000 tiket', 3001, 5000, 650000, 5, CURRENT_TIMESTAMP),
  ('event-package-5001-10000', '5.001–10.000 tiket', 5001, 10000, 1000000, 6, CURRENT_TIMESTAMP);

CREATE TABLE "event_activations" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "organizerId" TEXT NOT NULL,
  "paidAmount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "event_activations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_activations_paidAmount_check" CHECK ("paidAmount" >= 0)
);
CREATE UNIQUE INDEX "event_activations_eventId_key" ON "event_activations"("eventId");
CREATE INDEX "event_activations_organizerId_idx" ON "event_activations"("organizerId");

CREATE TABLE "event_activation_payments" (
  "id" TEXT NOT NULL,
  "invoiceNumber" TEXT NOT NULL,
  "providerOrderId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "organizerId" TEXT NOT NULL,
  "kind" "ActivationPaymentKind" NOT NULL,
  "status" "ActivationPaymentStatus" NOT NULL DEFAULT 'PENDING',
  "grossAmount" INTEGER NOT NULL,
  "previousPaidAmount" INTEGER NOT NULL DEFAULT 0,
  "ticketFee" INTEGER NOT NULL,
  "gateActivationFee" INTEGER NOT NULL,
  "additionalGateFee" INTEGER NOT NULL,
  "ticketQuota" INTEGER NOT NULL,
  "categoryCount" INTEGER NOT NULL,
  "gateAccountCount" INTEGER NOT NULL,
  "pricingSnapshot" JSONB NOT NULL,
  "detailsSnapshot" JSONB NOT NULL,
  "snapToken" TEXT,
  "redirectUrl" TEXT,
  "transactionId" TEXT,
  "paymentType" TEXT,
  "rawNotification" JSONB,
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "event_activation_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_activation_payments_amounts_check" CHECK (
    "grossAmount" >= 0 AND "previousPaidAmount" >= 0 AND "ticketFee" >= 0 AND
    "gateActivationFee" >= 0 AND "additionalGateFee" >= 0 AND
    "ticketQuota" >= 0 AND "categoryCount" >= 0 AND "gateAccountCount" >= 0
  )
);
CREATE UNIQUE INDEX "event_activation_payments_invoiceNumber_key" ON "event_activation_payments"("invoiceNumber");
CREATE UNIQUE INDEX "event_activation_payments_providerOrderId_key" ON "event_activation_payments"("providerOrderId");
CREATE INDEX "event_activation_payments_eventId_status_idx" ON "event_activation_payments"("eventId", "status");
CREATE INDEX "event_activation_payments_organizerId_createdAt_idx" ON "event_activation_payments"("organizerId", "createdAt");
CREATE INDEX "event_activation_payments_status_createdAt_idx" ON "event_activation_payments"("status", "createdAt");

CREATE TABLE "event_quota_changes" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "activationPaymentId" TEXT,
  "requestedById" TEXT NOT NULL,
  "status" "QuotaChangeStatus" NOT NULL,
  "additionalAmount" INTEGER NOT NULL DEFAULT 0,
  "beforeSnapshot" JSONB NOT NULL,
  "afterSnapshot" JSONB NOT NULL,
  "appliedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "event_quota_changes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "event_quota_changes_additionalAmount_check" CHECK ("additionalAmount" >= 0)
);
CREATE UNIQUE INDEX "event_quota_changes_activationPaymentId_key" ON "event_quota_changes"("activationPaymentId");
CREATE INDEX "event_quota_changes_eventId_createdAt_idx" ON "event_quota_changes"("eventId", "createdAt");
CREATE INDEX "event_quota_changes_status_idx" ON "event_quota_changes"("status");

ALTER TABLE "event_activations" ADD CONSTRAINT "event_activations_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_activations" ADD CONSTRAINT "event_activations_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_activation_payments" ADD CONSTRAINT "event_activation_payments_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_activation_payments" ADD CONSTRAINT "event_activation_payments_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_quota_changes" ADD CONSTRAINT "event_quota_changes_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_quota_changes" ADD CONSTRAINT "event_quota_changes_activationPaymentId_fkey" FOREIGN KEY ("activationPaymentId") REFERENCES "event_activation_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "event_quota_changes" ADD CONSTRAINT "event_quota_changes_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "event_activations" ("id", "eventId", "organizerId", "paidAmount", "updatedAt")
SELECT
  'legacy-' || e."id",
  e."id",
  e."organizerId",
  (
    CASE
      WHEN COALESCE(SUM(c."quota") FILTER (WHERE c."isActive"), 0) BETWEEN 1 AND 100 THEN 75000
      WHEN COALESCE(SUM(c."quota") FILTER (WHERE c."isActive"), 0) BETWEEN 101 AND 500 THEN 150000
      WHEN COALESCE(SUM(c."quota") FILTER (WHERE c."isActive"), 0) BETWEEN 501 AND 1000 THEN 250000
      WHEN COALESCE(SUM(c."quota") FILTER (WHERE c."isActive"), 0) BETWEEN 1001 AND 3000 THEN 450000
      WHEN COALESCE(SUM(c."quota") FILTER (WHERE c."isActive"), 0) BETWEEN 3001 AND 5000 THEN 650000
      ELSE 1000000
    END
    + 150000
    + GREATEST(e."gateAccountCount" - 5, 0) * 25000
  )::INTEGER,
  CURRENT_TIMESTAMP
FROM "events" e
LEFT JOIN "ticket_categories" c ON c."eventId" = e."id"
WHERE e."status" IN ('PENDING_REVIEW', 'PUBLISHED', 'ONGOING', 'FINISHED')
GROUP BY e."id";
