const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

const token = sessionStorage.getItem("adminToken");

if (!token) {
    window.location.href = "./login.html";
}

// Elements
const table = document.getElementById("registrationTable");
const total = document.getElementById("totalRegistrations");
const departmentsCount = document.getElementById("departmentsCount");
const alternateContactsCount = document.getElementById("alternateContactsCount");

const downloadButton =
    document.getElementById("downloadButton");

const logoutButton =
    document.getElementById("logoutButton");

// Store registrations globally
let registrations = [];


// Load registrations
async function loadRegistrations() {

    try {

        if (!API_URL) {
            throw new Error("Admin dashboard is not configured. Set VITE_API_URL in the frontend environment.");
        }

        const response = await fetch(
            `${API_URL}/api/registrations`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (response.status === 401) {

            sessionStorage.removeItem("adminToken");

            window.location.href = "./login.html";

            return;
        }

        if (!response.ok) {

            throw new Error(
                `Failed to load registrations: ${response.status}`
            );

        }

        const data = await response.json();

        registrations = data.registrations || [];

        displayRegistrations();

        updateStatistics();

    } catch (error) {

        console.error(
            "Error loading registrations:",
            error
        );

    }
}


// Display registrations
function displayRegistrations() {

    table.innerHTML = "";

    registrations.forEach(
        (registration, index) => {

            const row =
                document.createElement("tr");

            const values = [
                index + 1,
                registration.fullName,
                registration.department,
                registration.contactNumber,
                registration.parentName,
                registration.parentPhoneNumber,
                registration.parentAlternatePhoneNumber,
            ];

            values.forEach((value) => {
                const cell = document.createElement("td");
                cell.textContent = String(value ?? "");
                row.appendChild(cell);
            });

            table.appendChild(row);

        }
    );

}


// Statistics
function updateStatistics() {

    total.textContent =
        registrations.length;

    departmentsCount.textContent = new Set(
        registrations.map((registration) => registration.department)
    ).size;

    alternateContactsCount.textContent = registrations.filter(
        (registration) => Boolean(registration.parentAlternatePhoneNumber)
    ).length;

}


// Download CSV
downloadButton.addEventListener(
    "click",
    () => {

        const headers = [
            "Full Name",
            "Department",
            "Contact Number",
            "Parent Name",
            "Parent's Phone Number",
            "Parent's Alternate Phone Number",
        ];

        const rows =
            registrations.map(
                registration => [

                    registration.fullName,
                    registration.department,
                    registration.contactNumber,
                    registration.parentName,
                    registration.parentPhoneNumber,
                    registration.parentAlternatePhoneNumber

                ]
            );

        const csv = [
            headers,
            ...rows
        ]
            .map(row =>
                row
                    .map(value =>
                        `"${String(value)
                            .replaceAll('"', '""')}"`
                    )
                    .join(",")
            )
            .join("\n");

        const blob =
            new Blob(
                [csv],
                {
                    type:
                        "text/csv;charset=utf-8;"
                }
            );

        const url =
            URL.createObjectURL(blob);

        const link =
            document.createElement("a");

        link.href = url;

        link.download =
            "camp-registrations.csv";

        link.click();

        URL.revokeObjectURL(url);

    }
);


// Logout
logoutButton.addEventListener(
    "click",
    () => {

        sessionStorage.removeItem(
            "adminToken"
        );

        window.location.href =
            "./login.html";

    }
);


// Load data
loadRegistrations();
