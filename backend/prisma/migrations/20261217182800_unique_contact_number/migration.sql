-- Preserve all rows and stop before changing indexes when stored values are invalid or duplicated.
BEGIN;

LOCK TABLE "Registration" IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    invalid_record_ids TEXT;
    duplicate_record_ids TEXT;
BEGIN
    SELECT string_agg("id"::TEXT, ', ' ORDER BY "id")
    INTO invalid_record_ids
    FROM "Registration"
    WHERE "contactNumber" !~ '^[0-9]{10}$';

    IF invalid_record_ids IS NOT NULL THEN
        RAISE EXCEPTION
            'Cannot enforce contact number format. Correct registration IDs manually without deleting records: %',
            invalid_record_ids;
    END IF;

    SELECT string_agg(format('[%s]', duplicate_ids), ', ')
    INTO duplicate_record_ids
    FROM (
        SELECT array_agg("id" ORDER BY "id") AS duplicate_ids
        FROM "Registration"
        GROUP BY REGEXP_REPLACE("contactNumber", '[^0-9]', '', 'g')
        HAVING COUNT(*) > 1
    ) AS duplicates;

    IF duplicate_record_ids IS NOT NULL THEN
        RAISE EXCEPTION
            'Cannot enforce unique contact numbers. Resolve duplicate record IDs manually, then retry: %',
            duplicate_record_ids;
    END IF;
END $$;

ALTER TABLE "Registration"
ADD CONSTRAINT "Registration_contactNumber_format_check"
CHECK ("contactNumber" ~ '^[0-9]{10}$');

DROP INDEX "Registration_contactNumber_idx";

CREATE UNIQUE INDEX "Registration_contactNumber_key"
ON "Registration" ("contactNumber");

COMMIT;
