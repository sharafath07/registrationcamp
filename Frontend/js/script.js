const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

async function readApiResponse(response) {
    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        const message = response.status === 404
            ? "The registration API returned 404. Redeploy the Render backend with the repository's Render configuration."
            : `The registration server returned an unexpected response (${response.status}). Please try again later.`;
        throw new Error(message);
    }

    return response.json();
}

const form = document.getElementById("regForm");
const duplicateContactMessage =
    "This contact number is already registered. Please use a different number.";

const departments = [
    "Physics",
    "Botany",
    "Mathematics",
    "Chemistry",
    "Zoology",
    "Geology",
    "Computer Science",
    "B.Com Finance (Aided)",
    "B.Com Finance (Self 1)",
    "B.Com Finance (Self 2)",
    "B.Com CA (Self)",
    "Psychology (Aided)",
    "Psychology (Self)",
    "BBA (Aided)",
    "BBA (Self)",
    "BCA (Self)",
    "Statistics",
    "Multimedia",
    "BA Arabic",
    "English (Aided)",
    "English (SF)",
    "Sociology",
    "Malayalam",
    "Economics",
    "BVoc IT",
    "Bvoc Auto",
];

const phoneFieldIds = [
    "contactNumber",
    "parentPhoneNumber",
    "parentAlternatePhoneNumber",
];
const phoneFieldLabels = {
    contactNumber: "Student contact number",
    parentPhoneNumber: "Parent's phone number",
    parentAlternatePhoneNumber: "Parent's alternate phone number",
};

// Validation rules
const rules = {

    fullName: (value) =>
        value.trim().length >= 2
            ? ""
            : "Enter your full name.",

    department: (value) =>
        departments.includes(value)
            ? ""
            : "Select your department.",

    contactNumber: (value) =>
        /^[0-9]{10}$/.test(value)
            ? ""
            : "Enter a 10-digit contact number.",

    parentName: (value) =>
        value.trim().length >= 2
            ? ""
            : "Enter your parent's name.",

    parentPhoneNumber: (value) =>
        /^[0-9]{10}$/.test(value)
            ? ""
            : "Enter a 10-digit parent phone number.",

    parentAlternatePhoneNumber: (value) =>
        /^[0-9]{10}$/.test(value)
            ? ""
            : "Enter a 10-digit alternate phone number."

};


// Check individual field
function check(input) {

    const field =
        input.closest(".field");

    const message =
        validateField(input);

    field.classList.toggle(
        "invalid",
        Boolean(message)
    );

    field.querySelector(
        ".error"
    ).textContent = message;

    return !message;
}

function validateField(input) {
    const basicMessage = rules[input.id](input.value);
    if (basicMessage || !phoneFieldIds.includes(input.id)) return basicMessage;

    const currentIndex = phoneFieldIds.indexOf(input.id);
    const previousDuplicate = phoneFieldIds
        .slice(0, currentIndex)
        .find((id) => document.getElementById(id).value === input.value);

    // Report a conflict only on the later field, so the first valid number
    // does not appear to be the source of the duplicate.
    return previousDuplicate
        ? `${phoneFieldLabels[input.id]} must be different from ${phoneFieldLabels[previousDuplicate].toLowerCase()}.`
        : "";
}

function validateContactNumbers() {
    phoneFieldIds.forEach((id) => {
        const input = document.getElementById(id);
        const field = input.closest(".field");
        if (input.value.length === 10 || field.classList.contains("invalid")) {
            check(input);
        }
    });
}


// Allow only numbers in phone fields
document
    .querySelectorAll('input[type="tel"]')
    .forEach((input) => {

        input.addEventListener(
            "input",
            () => {

                input.value =
                    input.value.replace(
                        /\D/g,
                        ""
                    ).slice(0, 10);

                validateContactNumbers();

            }
        );

    });


// Validate fields when user leaves them
Object.keys(rules).forEach((id) => {

    const input =
        document.getElementById(id);


    input.addEventListener(
        "blur",
        () => {
            check(input);
        }
    );


    input.addEventListener(
        "change",
        () => {
            check(input);
        }
    );

});


// Submit form
form.addEventListener(
    "submit",
    async (event) => {

        event.preventDefault();
        showFormError("");


        // Validate all fields
        const allValid =
            Object.keys(rules)
                .map((id) => {

                    return check(
                        document.getElementById(id)
                    );

                })
                .every(Boolean);


        // Stop if validation fails
        if (!allValid) {

            form
                .querySelector(
                    ".invalid input, .invalid select"
                )
                ?.focus();

            return;
        }

        const contactNumber =
            document.getElementById("contactNumber");

        if (!API_URL) {
            showFormError("Registration is not configured. Set VITE_API_URL in the frontend environment.");
            return;
        }

        setLoading(true, "Checking your details", "This will only take a moment.");

        try {
            const availabilityResponse = await fetch(
                `${API_URL}/api/registrations/check-contact?contactNumber=${encodeURIComponent(contactNumber.value.trim())}`
            );
            const availability = await readApiResponse(availabilityResponse);

            if (availabilityResponse.status === 409) {
                setLoading(false);
                showContactNumberError(duplicateContactMessage);
                contactNumber.focus();
                return;
            }

            if (!availabilityResponse.ok || !availability.available) {
                throw new Error(
                    availability.message || "Unable to check this contact number."
                );
            }
        } catch (error) {
            console.error(error);
            setLoading(false);
            showFormError(
                error instanceof Error && error.message !== "Failed to fetch"
                    ? error.message
                    : "Unable to connect to the registration server. Please try again shortly."
            );
            return;
        }

        // Get form data
        const data =
            Object.fromEntries(
                new FormData(form).entries()
            );


        try {

            setLoading(true, "Sending your registration", "Please keep this page open.");

            // Send data to backend
            const response =
                await fetch(
                    `${API_URL}/api/registrations`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json",
                        },

                        body:
                            JSON.stringify(data),
                    }
                );


            const result = await readApiResponse(response);


            // Backend returned an error
            if (!response.ok) {

                if (
                    response.status === 409 &&
                    result.message === duplicateContactMessage
                ) {
                    setLoading(false);
                    showContactNumberError(duplicateContactMessage);
                    contactNumber.focus();
                    return;
                }

                if (response.status === 400 && result.field && phoneFieldLabels[result.field]) {
                    setLoading(false);
                    showFieldError(result.field, result.message || "Use a different contact number.");
                    document.getElementById(result.field).focus();
                    return;
                }

                showFormError(
                    result.message ||
                    "Registration failed."
                );
                setLoading(false);

                console.log(result);

                return;
            }


            // Registration successful
            setLoading(true, "Registration confirmed", "Taking you to the confirmation page…");
            window.location.href =
                "success.html";


        } catch (error) {

            console.error(error);
            setLoading(false);

            showFormError(error instanceof Error && error.message !== "Failed to fetch"
                ? error.message
                : "Unable to connect to the registration server. Please try again shortly.");

        }

    }
);

function showFormError(message) {
    const error = document.getElementById("formError");
    error.textContent = message;
    error.classList.toggle("visible", Boolean(message));
}

function setLoading(active, title, description) {
    const loader = document.getElementById("pageLoader");
    const titleElement = document.getElementById("loadingTitle");
    const descriptionElement = document.getElementById("loadingDescription");
    const submitButton = form.querySelector('button[type="submit"]');

    if (title) titleElement.textContent = title;
    if (description) descriptionElement.textContent = description;
    loader.classList.toggle("is-hidden", !active);
    loader.setAttribute("aria-hidden", String(!active));
    form.setAttribute("aria-busy", String(active));
    submitButton.disabled = active;
}

let initialLoadFinished = false;

function finishInitialLoad() {
    if (initialLoadFinished) return;
    initialLoadFinished = true;
    const main = document.querySelector("main");
    main.setAttribute("aria-busy", "false");
    setLoading(false);
}

window.addEventListener("load", () => {
    window.setTimeout(finishInitialLoad, 220);
}, { once: true });

window.setTimeout(finishInitialLoad, 5000);

function showContactNumberError(message) {
    showFieldError("contactNumber", message);
}

function showFieldError(fieldId, message) {
    const input = document.getElementById(fieldId);
    const field = input.closest(".field");

    field.classList.add("invalid");
    field.querySelector(".error").textContent = message;
}
