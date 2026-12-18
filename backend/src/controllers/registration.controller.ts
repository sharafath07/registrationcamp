import { Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { DEPARTMENTS } from "../constants/departments.js";

const DUPLICATE_CONTACT_MESSAGE =
    "This contact number is already registered. Please use a different number.";

async function contactNumberExists(contactNumber: string) {
    const [result] = await prisma.$queryRaw<{ exists: boolean }[]>(
        Prisma.sql`
            SELECT EXISTS (
                SELECT 1
                FROM "Registration"
                WHERE BTRIM("contactNumber") = ${contactNumber}
            ) AS "exists"
        `
    );

    return result.exists;
}

export async function checkContactNumber(
    req: Request,
    res: Response
) {
    const contactNumber =
        typeof req.query.contactNumber === "string"
            ? req.query.contactNumber.trim()
            : "";

    if (!/^[0-9]{10}$/.test(contactNumber)) {
        return res.status(400).json({
            message: "Enter a 10-digit contact number.",
        });
    }

    try {
        const exists = await contactNumberExists(contactNumber);

        if (exists) {
            return res.status(409).json({
                available: false,
                message: DUPLICATE_CONTACT_MESSAGE,
            });
        }

        return res.json({
            available: true,
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Unable to check this contact number.",
        });
    }
}

export async function createRegistration(
    req: Request,
    res: Response
) {
    try {
        const body: unknown = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return res.status(400).json({
                message: "A valid registration is required.",
            });
        }

        const fields = body as Record<string, unknown>;
        const fullName = typeof fields.fullName === "string" ? fields.fullName.trim() : "";
        const department = fields.department;
        const contactNumber = typeof fields.contactNumber === "string" ? fields.contactNumber.trim() : "";
        const parentName = typeof fields.parentName === "string" ? fields.parentName.trim() : "";
        const parentPhoneNumber = typeof fields.parentPhoneNumber === "string"
            ? fields.parentPhoneNumber.trim()
            : "";
        const parentAlternatePhoneNumber = typeof fields.parentAlternatePhoneNumber === "string"
            ? fields.parentAlternatePhoneNumber.trim()
            : "";

        if (!fullName || !parentName || !contactNumber || !parentPhoneNumber || !parentAlternatePhoneNumber) {
            return res.status(400).json({
                message: "All fields are required.",
            });
        }

        if (fullName.length < 2 || parentName.length < 2) {
            return res.status(400).json({
                message: "Names must contain at least 2 characters.",
            });
        }

        if (
            !/^[0-9]{10}$/.test(contactNumber) ||
            !/^[0-9]{10}$/.test(parentPhoneNumber) ||
            !/^[0-9]{10}$/.test(parentAlternatePhoneNumber)
        ) {
            return res.status(400).json({
                message: "All phone numbers must contain exactly 10 digits.",
            });
        }

        const phoneNumbers = [
            ["contactNumber", contactNumber],
            ["parentPhoneNumber", parentPhoneNumber],
            ["parentAlternatePhoneNumber", parentAlternatePhoneNumber],
        ] as const;
        const seenPhoneNumbers = new Set<string>();
        const duplicatePhone = phoneNumbers.find(([, number]) => {
            if (seenPhoneNumbers.has(number)) return true;
            seenPhoneNumbers.add(number);
            return false;
        });

        if (duplicatePhone) {
            return res.status(400).json({
                field: duplicatePhone[0],
                message: "Student, parent, and alternate contact numbers must all be different.",
            });
        }

        if (
            typeof department !== "string" ||
            !DEPARTMENTS.some((approvedDepartment) => approvedDepartment === department)
        ) {
            return res.status(400).json({
                message: "Select a valid department.",
            });
        }

        if (await contactNumberExists(contactNumber)) {
            return res.status(409).json({
                message: DUPLICATE_CONTACT_MESSAGE,
            });
        }

        const registration =
            await prisma.registration.create({
                data: {
                    fullName,
                    contactNumber,
                    department,
                    parentName,
                    parentPhoneNumber,
                    parentAlternatePhoneNumber,
                },
            });

        return res.status(201).json({
            message: "Registration successful.",
            registration,
        });

    } catch (error) {

        // Preserve the existing duplicate-contact response if the database enforces uniqueness.
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return res.status(409).json({
            message: DUPLICATE_CONTACT_MESSAGE,
            });
        }

        console.error(error);

        return res.status(500).json({
            message: "Something went wrong.",
        });
    }
}


// Get registrations
export async function getRegistrations(
    _req: Request,
    res: Response
) {

    try {

        const registrations =
            await prisma.registration.findMany({

                orderBy: {
                    createdAt: "desc",
                },

            });


        return res.json({
            registrations,
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            message: "Failed to fetch registrations.",
        });

    }

}
