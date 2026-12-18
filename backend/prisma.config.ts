import "dotenv/config";

import { defineConfig } from "prisma/config";

const migrationDatabaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

if (!migrationDatabaseUrl) {
  throw new Error("Set DIRECT_URL to Neon’s direct, non-pooled connection string before running Prisma migrations.");
}

if (new URL(migrationDatabaseUrl).hostname.includes("-pooler.")) {
  throw new Error("Prisma migrations require Neon’s direct endpoint. Set DIRECT_URL to a host without '-pooler'.");
}

export default defineConfig({
  schema: "prisma/schema.prisma",

  migrations: {
    path: "prisma/migrations",
  },

  datasource: {
    url: migrationDatabaseUrl,
  },
});
