export const DUPLICATE_CONTACT_MESSAGE =
    "This contact number is already registered. Please use a different number.";

export const SAME_REGISTRATION_CONTACT_MESSAGE =
    "Student, parent, and alternate contact numbers must all be different.";

/** Normalize a local 10-digit phone number, allowing common visual separators. */
export function normalizeContactNumber(value: unknown): string | null {
    if (typeof value !== "string") return null;

    const trimmed = value.trim();
    if (!trimmed || !/^[0-9\s().-]+$/.test(trimmed)) return null;

    const digits = trimmed.replace(/[^0-9]/g, "");
    return /^[0-9]{10}$/.test(digits) ? digits : null;
}

export function findDuplicateContactField(
    contactNumber: string,
    parentPhoneNumber: string,
    parentAlternatePhoneNumber: string
): "contactNumber" | "parentPhoneNumber" | "parentAlternatePhoneNumber" | null {
    const numbers = [
        ["contactNumber", contactNumber],
        ["parentPhoneNumber", parentPhoneNumber],
        ["parentAlternatePhoneNumber", parentAlternatePhoneNumber],
    ] as const;
    const seen = new Set<string>();

    for (const [field, number] of numbers) {
        if (seen.has(number)) return field;
        seen.add(number);
    }

    return null;
}
