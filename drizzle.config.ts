import { defineConfig } from "drizzle-kit";

// DRIZZLE_ENV=dev targets the local docker database (.env.dev) and never reads production settings.
const dev = process.env.DRIZZLE_ENV === "dev";
process.loadEnvFile(dev ? ".env.dev" : ".env.local");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Migrations use the direct (unpooled) connection.
  dbCredentials: { url: dev ? process.env.DATABASE_URL! : (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL!) },
});
