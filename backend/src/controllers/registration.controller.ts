import { Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { DEPARTMENTS } from "../constants/departments.js";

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

        if (
            typeof department !== "string" ||
            !DEPARTMENTS.some((approvedDepartment) => approvedDepartment === department)
        ) {
            return res.status(400).json({
                message: "Select a valid department.",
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
                message:
                    "This contact number is already registered.",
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