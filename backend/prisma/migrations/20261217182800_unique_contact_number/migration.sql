-- Refuse the migration when existing rows share a normalized contact number.
-- Record IDs are reported so an operator can resolve duplicates without data loss.
BEGIN;

LOCK TABLE "Registration" IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    duplicate_record_ids TEXT;
BEGIN
    SELECT string_agg(format('[%s]', duplicate_ids), ', ')
    INTO duplicate_record_ids
    FROM (
        SELECT array_agg("id" ORDER BY "id") AS duplicate_ids
        FROM "Registration"
        GROUP BY BTRIM("contactNumber")
        HAVING COUNT(*) > 1
    ) AS duplicates;

    IF duplicate_record_ids IS NOT NULL THEN
        RAISE EXCEPTION
            'Cannot enforce unique contact numbers. Resolve duplicate record IDs manually, then retry: %',
            duplicate_record_ids;
    END IF;
END $$;

DROP INDEX "Registration_contactNumber_idx";

CREATE UNIQUE INDEX "Registration_contactNumber_key"
ON "Registration" ("contactNumber");

CREATE UNIQUE INDEX "Registration_contactNumber_normalized_key"
ON "Registration" (BTRIM("contactNumber"));

COMMIT;
