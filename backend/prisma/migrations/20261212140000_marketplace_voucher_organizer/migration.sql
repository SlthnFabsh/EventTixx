-- AlterTable
ALTER TABLE "vouchers" ADD COLUMN "organizerId" TEXT;

-- Backfill dari event
UPDATE "vouchers" v
SET "organizerId" = e."organizerId"
FROM "events" e
WHERE e."id" = v."eventId" AND v."organizerId" IS NULL;

-- Backfill dari membership OWNER pembuat voucher
UPDATE "vouchers" v
SET "organizerId" = om."organizerId"
FROM "organizer_members" om
WHERE om."userId" = v."createdById"
  AND om."memberRole" = 'OWNER'
  AND v."organizerId" IS NULL;

-- Fallback ke organizer pertama bila voucher tidak punya event
UPDATE "vouchers"
SET "organizerId" = (SELECT "id" FROM "organizers" ORDER BY "createdAt" ASC LIMIT 1)
WHERE "organizerId" IS NULL
  AND EXISTS (SELECT 1 FROM "organizers");

ALTER TABLE "vouchers" ALTER COLUMN "organizerId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "organizers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "vouchers_organizerId_isActive_idx" ON "vouchers"("organizerId", "isActive");
