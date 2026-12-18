import "dotenv/config";

import { defineConfig } from "prisma/config";

const migrationDatabaseUrl =
  process.env.DIRECT_URL ??
  process.env.DATABASE_URL_UNPOOLED ??
  process.env.DATABASE_URL;
const isMigrationCommand = process.argv.some((argument) => argument === "migrate");

if (!migrationDatabaseUrl) {
  throw new Error("Set DATABASE_URL before running Prisma commands.");
}

if (isMigrationCommand && new URL(migrationDatabaseUrl).hostname.includes("-pooler.")) {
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
