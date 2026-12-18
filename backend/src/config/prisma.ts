import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client.js";


const configuredConnectionString = process.env.DATABASE_URL!;
const connectionString = configuredConnectionString.replace(
    /([?&])sslmode=require(?=(&|$))/i,
    "$1sslmode=verify-full"
);


const adapter =
    new PrismaPg({
        connectionString,
    });


export const prisma =
    new PrismaClient({
        adapter,
    });
