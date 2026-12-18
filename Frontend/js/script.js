const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

async function readApiResponse(response) {
    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        const message = response.status === 404
            ? `The registration API route was not found at ${response.url}. Check that the Render service is running the backend app.`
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
        rules[input.id](input.value);

    field.classList.toggle(
        "invalid",
        Boolean(message)
    );

    field.querySelector(
        ".error"
    ).textContent = message;

    return !message;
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

        try {
            const availabilityResponse = await fetch(
                `${API_URL}/api/registrations/check-contact?contactNumber=${encodeURIComponent(contactNumber.value.trim())}`
            );
            const availability = await readApiResponse(availabilityResponse);

            if (availabilityResponse.status === 409) {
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
                    showContactNumberError(duplicateContactMessage);
                    contactNumber.focus();
                    return;
                }

                showFormError(
                    result.message ||
                    "Registration failed."
                );

                console.log(result);

                return;
            }


            // Registration successful
            window.location.href =
                "success.html";


        } catch (error) {

            console.error(error);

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

function showContactNumberError(message) {
    const input = document.getElementById("contactNumber");
    const field = input.closest(".field");

    field.classList.add("invalid");
    field.querySelector(".error").textContent = message;
}
