-- Preserve existing registrations while aligning the schema with the current form.
ALTER TABLE "Registration" RENAME COLUMN "phone" TO "contactNumber";
ALTER TABLE "Registration" RENAME COLUMN "parentPhone" TO "parentPhoneNumber";
ALTER TABLE "Registration" DROP COLUMN "year";
ALTER TABLE "Registration"
ADD COLUMN "parentAlternatePhoneNumber" TEXT NOT NULL DEFAULT '';
ALTER INDEX "Registration_phone_idx" RENAME TO "Registration_contactNumber_idx";
