import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (value) => value.startsWith("mysql://") || value.startsWith("mysql2://"),
      "DATABASE_URL must be a valid MySQL connection string",
    ),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SHOP_NAME: z.string().min(1).default("Love Cee"),
  SHOP_TIMEZONE: z.string().min(1).default("Asia/Manila"),
  SHOP_CURRENCY: z.string().length(3).default("PHP"),
  SHOP_LOCALE: z.string().min(2).default("en-PH"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Validates and caches runtime server environment variables.
 * Invoked lazily so static Next.js builds do not require live runtime secrets.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${formatted}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetServerEnvCache(): void {
  cachedEnv = null;
}
