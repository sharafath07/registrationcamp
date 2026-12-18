import assert from "node:assert/strict";
import test from "node:test";
import {
    findDuplicateContactField,
    normalizeContactNumber,
} from "./contact-number.js";

test("normalizes whitespace, parentheses, spaces, and dashes", () => {
    assert.equal(normalizeContactNumber("  (944) 657-2592  "), "9446572592");
});

test("rejects missing, blank, whitespace-only, malformed, and wrong-length numbers", () => {
    for (const value of [undefined, null, "", "   ", "94465 7259", "12345678901", "phone9446572592", "+91 9446572592"]) {
        assert.equal(normalizeContactNumber(value), null, `expected ${String(value)} to be rejected`);
    }
});

test("keeps distinct normalized contact numbers", () => {
    assert.equal(
        findDuplicateContactField("9446572592", "9876543210", "9123456780"),
        null
    );
});

test("identifies repeated numbers in each parent contact position", () => {
    assert.equal(
        findDuplicateContactField("9446572592", "9446572592", "9123456780"),
        "parentPhoneNumber"
    );
    assert.equal(
        findDuplicateContactField("9446572592", "9876543210", "9446572592"),
        "parentAlternatePhoneNumber"
    );
    assert.equal(
        findDuplicateContactField("9446572592", "9876543210", "9876543210"),
        "parentAlternatePhoneNumber"
    );
});
