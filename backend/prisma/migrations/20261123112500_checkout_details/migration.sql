CREATE TYPE "AttendeeGender" AS ENUM ('MALE', 'FEMALE');
CREATE TYPE "TaxBasis" AS ENUM ('TICKET_SUBTOTAL', 'AFTER_DISCOUNT', 'AFTER_SERVICE_FEE');

ALTER TABLE "orders"
  ADD COLUMN "serviceFeeAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "serviceFeeRateBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "localTaxAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "localTaxRateBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "taxBasis" "TaxBasis" NOT NULL DEFAULT 'TICKET_SUBTOTAL',
  ADD COLUMN "protectionAmount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "orders"
  ADD CONSTRAINT chk_order_price_components CHECK (
    "serviceFeeAmount" >= 0
    AND "serviceFeeRateBps" BETWEEN 0 AND 10000
    AND "localTaxAmount" >= 0
    AND "localTaxRateBps" BETWEEN 0 AND 10000
    AND "protectionAmount" >= 0
  );

CREATE TABLE "checkout_pricing_settings" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "serviceFeeRateBps" INTEGER NOT NULL DEFAULT 250,
  "localTaxRateBps" INTEGER NOT NULL DEFAULT 1000,
  "taxBasis" "TaxBasis" NOT NULL DEFAULT 'TICKET_SUBTOTAL',
  "protectionEnabled" BOOLEAN NOT NULL DEFAULT false,
  "protectionAmount" INTEGER NOT NULL DEFAULT 10000,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "checkout_pricing_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT chk_checkout_pricing_settings_id CHECK ("id" = 1),
  CONSTRAINT chk_checkout_pricing_settings_values CHECK (
    "serviceFeeRateBps" BETWEEN 0 AND 10000
    AND "localTaxRateBps" BETWEEN 0 AND 10000
    AND "protectionAmount" >= 0
  )
);

INSERT INTO "checkout_pricing_settings" ("id") VALUES (1);

CREATE TABLE "order_attendees" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "orderItemId" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "fullName" TEXT NOT NULL,
  "dateOfBirth" DATE NOT NULL,
  "gender" "AttendeeGender" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_attendees_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "order_attendees_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "order_attendees_orderItemId_fkey" FOREIGN KEY ("orderItemId")
    REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "order_attendees_orderItemId_position_key"
  ON "order_attendees"("orderItemId", "position");
CREATE INDEX "order_attendees_orderId_idx" ON "order_attendees"("orderId");
CREATE INDEX "order_attendees_orderItemId_idx" ON "order_attendees"("orderItemId");

ALTER TABLE "tickets"
  ADD COLUMN "orderAttendeeId" TEXT;

CREATE UNIQUE INDEX "tickets_orderAttendeeId_key" ON "tickets"("orderAttendeeId");

ALTER TABLE "tickets"
  ADD CONSTRAINT "tickets_orderAttendeeId_fkey" FOREIGN KEY ("orderAttendeeId")
    REFERENCES "order_attendees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
