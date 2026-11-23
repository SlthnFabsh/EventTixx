CREATE TABLE "pending_account_credentials" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "encryptedPassword" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pending_account_credentials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pending_account_credentials_orderId_fkey" FOREIGN KEY ("orderId")
    REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "pending_account_credentials_orderId_key"
  ON "pending_account_credentials"("orderId");
