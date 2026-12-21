import { existsSync } from "node:fs";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { prepareDrizzleKitUrl } from "./src/lib/db-connection";

if (existsSync(".env.local")) {
  loadEnv({ path: ".env.local" });
}
if (existsSync(".env")) {
  loadEnv({ path: ".env" });
}

const rawDatabaseUrl =
  process.env.DATABASE_URL ??
  "mysql://lovecee:lovecee_dev_password@localhost:3307/love_cee_v2?allowPublicKeyRetrieval=true";

export default defineConfig({
  schema: "./src/server/db/schema/index.ts",
  out: "./src/server/db/migrations",
  dialect: "mysql",
  dbCredentials: {
    url: prepareDrizzleKitUrl(rawDatabaseUrl, process.env.DATABASE_SSL),
  },
  strict: true,
  verbose: true,
});
