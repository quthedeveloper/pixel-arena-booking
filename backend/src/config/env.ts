import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  // One origin, or several comma-separated (e.g. localhost + deployed frontend)
  CLIENT_URL: z
    .string()
    .default("http://localhost:5173")
    .refine(
      (value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean)
          .every((origin) => z.string().url().safeParse(origin).success),
      "CLIENT_URL must be a URL or comma-separated list of URLs",
    ),
  ADMIN_NAME: z.string().default("Pixel Arena Admin"),
  ADMIN_EMAIL: z.string().email().default("admin@pixelarena.gh"),
  ADMIN_PASSWORD: z.string().min(8).default("change-this-admin-password"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment variables:\n${issues}\nSee backend/.env.example`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";

/** Frontend origins allowed by CORS, parsed from CLIENT_URL. */
export const clientOrigins = env.CLIENT_URL.split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
