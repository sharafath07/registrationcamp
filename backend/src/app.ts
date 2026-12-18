import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import registrationRoutes from "./routes/registration.routes.js";

const app = express();

app.use(
    cors({
        origin: process.env.FRONTEND_URL,
    })
);

app.use(express.json());

app.get("/", (_req, res) => {
    res.json({
        message: "College Camp Registration API",
        status: "running",
    });
});

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);

app.use(
    "/api/registrations",
    registrationRoutes
);

app.use("/api", (req, res) => {
    res.status(404).json({
        message: `API route not found: ${req.method} ${req.path}`,
    });
});

export default app;
