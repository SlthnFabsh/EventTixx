-- OTP-based registration: pending email verification records.
CREATE TABLE "registration_otps" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastSentAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "tokenHash" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registration_otps_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "registration_otps_email_key" ON "registration_otps"("email");
CREATE UNIQUE INDEX "registration_otps_tokenHash_key" ON "registration_otps"("tokenHash");

-- Customers promoted to organizer keep customer capabilities (points redemption).
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'EVENT_MANAGER' AND p."code" = 'point.use'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
