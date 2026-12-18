import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const disposableDatabaseConfirmed = process.env.REGISTRATION_TEST_DB_DISPOSABLE === "true";

test(
    "registration API validates, normalizes, lists, and safely de-duplicates registrations",
    { skip: !testDatabaseUrl || !disposableDatabaseConfirmed },
    async () => {
        if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required.");
        if (!disposableDatabaseConfirmed) {
            throw new Error("Set REGISTRATION_TEST_DB_DISPOSABLE=true only for a disposable test database.");
        }

        process.env.DATABASE_URL = testDatabaseUrl;
        const [{ default: app }, { prisma }] = await Promise.all([
            import("../src/app.js"),
            import("../src/config/prisma.js"),
        ]);

        const server = app.listen(0);
        await new Promise<void>((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });

        const address = server.address();
        if (!address || typeof address === "string") {
            throw new Error("Could not determine the test server address.");
        }

        const baseUrl = `http://127.0.0.1:${address.port}`;
        const createdNumbers = new Set<string>();
        const createdIds = new Set<number>();
        const baselineIds = (await prisma.registration.findMany({ select: { id: true } }))
            .map(({ id }) => id);

        async function newStudentNumber() {
            for (let attempt = 0; attempt < 30; attempt += 1) {
                const candidate = `7${String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, "0")}`;
                const existing = await prisma.registration.findUnique({
                    where: { contactNumber: candidate },
                    select: { id: true },
                });
                if (!existing && !createdNumbers.has(candidate)) {
                    createdNumbers.add(candidate);
                    return candidate;
                }
            }
            throw new Error("Could not allocate a test contact number.");
        }

        function payload(contactNumber: string, parentPhoneNumber: string, parentAlternatePhoneNumber: string) {
            return {
                fullName: "Integration Test Student",
                department: "Physics",
                contactNumber,
                parentName: "Integration Test Parent",
                parentPhoneNumber,
                parentAlternatePhoneNumber,
            };
        }

        async function postRegistration(body: ReturnType<typeof payload>) {
            const response = await fetch(`${baseUrl}/api/registrations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await response.json() as {
                message?: string;
                registration?: { id: number; contactNumber: string };
            };
            if (data.registration) createdIds.add(data.registration.id);
            return { response, data };
        }

        try {
            const student = await newStudentNumber();
            const parent = await newStudentNumber();
            const alternate = await newStudentNumber();
            const formattedStudent = `  (${student.slice(0, 3)}) ${student.slice(3, 6)}-${student.slice(6)}  `;

            const valid = await postRegistration(payload(formattedStudent, parent, alternate));
            assert.equal(valid.response.status, 201, "a formatted, new 10-digit number should register");
            assert.equal(valid.data.registration?.contactNumber, student, "the stored number should be canonical digits");

            const duplicate = await postRegistration(payload(student, await newStudentNumber(), await newStudentNumber()));
            assert.equal(duplicate.response.status, 409, "an already-used student contact should be rejected");

            const empty = await postRegistration(payload("", await newStudentNumber(), await newStudentNumber()));
            assert.equal(empty.response.status, 400, "an empty contact should be rejected");

            const whitespace = await postRegistration(payload("  \t  ", await newStudentNumber(), await newStudentNumber()));
            assert.equal(whitespace.response.status, 400, "a whitespace-only contact should be rejected");

            const invalid = await postRegistration(payload("12345", await newStudentNumber(), await newStudentNumber()));
            assert.equal(invalid.response.status, 400, "a malformed contact should be rejected");

            const repeatedParent = await newStudentNumber();
            const repeatedAlternate = await newStudentNumber();
            const sameRegistrationNumber = await postRegistration(
                payload(repeatedParent, repeatedParent, repeatedAlternate)
            );
            assert.equal(sameRegistrationNumber.response.status, 400, "the three contacts in one registration must differ");

            const distinctStudent = await newStudentNumber();
            const distinct = await postRegistration(
                payload(distinctStudent, await newStudentNumber(), await newStudentNumber())
            );
            assert.equal(distinct.response.status, 201, "a different valid student contact should register");

            const concurrentStudent = await newStudentNumber();
            const firstConcurrentPayload = payload(
                concurrentStudent,
                await newStudentNumber(),
                await newStudentNumber()
            );
            const secondConcurrentPayload = payload(
                concurrentStudent,
                await newStudentNumber(),
                await newStudentNumber()
            );
            const concurrent = await Promise.all([
                postRegistration(firstConcurrentPayload),
                postRegistration(secondConcurrentPayload),
            ]);
            assert.deepEqual(
                concurrent.map(({ response }) => response.status).sort(),
                [201, 409],
                "a database unique constraint should allow only one concurrent registration"
            );

            const firstId = valid.data.registration?.id;
            assert.ok(firstId, "the successful registration should include its id");
            const update = await fetch(`${baseUrl}/api/registrations/${firstId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contactNumber: distinctStudent }),
            });
            assert.equal(update.status, 404, "the application has no registration update workflow");

            const login = await fetch(`${baseUrl}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: process.env.ADMIN_USERNAME,
                    password: process.env.ADMIN_PASSWORD,
                }),
            });
            assert.equal(login.status, 200, "admin login should remain available");
            const loginData = await login.json() as { token: string };
            const listing = await fetch(`${baseUrl}/api/registrations`, {
                headers: { Authorization: `Bearer ${loginData.token}` },
            });
            assert.equal(listing.status, 200, "admin registration listing should remain available");
            const listingData = await listing.json() as { registrations: Array<{ id: number }> };
            assert.ok(listingData.registrations.some(({ id }) => id === firstId));

            const currentIds = new Set(
                (await prisma.registration.findMany({ select: { id: true } })).map(({ id }) => id)
            );
            assert.ok(baselineIds.every((id) => currentIds.has(id)), "all pre-existing test-branch rows should remain intact");
        } finally {
            if (createdNumbers.size > 0) {
                await prisma.registration.deleteMany({
                    where: { contactNumber: { in: [...createdNumbers] } },
                });
            }
            await new Promise<void>((resolve, reject) => {
                server.close((error) => error ? reject(error) : resolve());
            });
            await prisma.$disconnect();
        }
    }
);
