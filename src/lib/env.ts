import { z } from "zod";

const optionalUrl = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
  z.string().url("AUTH_URL must be a valid URL (e.g., http://localhost:3000)").optional()
);

const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string({ required_error: "DATABASE_URL is required" })
    .min(1, "DATABASE_URL cannot be empty")
    .refine(
      (val) =>
        val.startsWith("file:") ||
        val.startsWith("postgresql://") ||
        val.startsWith("postgres://"),
      "DATABASE_URL must start with file:, postgresql://, or postgres://"
    ),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET must be at least 16 characters")
    .default("dev-only-fallback-secret-change-in-production"),
  AUTH_URL: optionalUrl,
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

function validateServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error(
      "src/lib/env.ts contains server-only secrets and must never be imported in a Client Component ('use client')."
    );
  }

  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET || undefined,
    AUTH_URL: process.env.AUTH_URL,
    NODE_ENV: process.env.NODE_ENV,
  });

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const details = Object.entries(fieldErrors)
      .map(([key, msgs]) => `  - ${key}: ${(msgs ?? []).join(", ")}`)
      .join("\n");

    console.error(
      `\n[env] Invalid or missing server environment variables:\n${details}\n` +
        `Copy .env.example to .env and ensure DATABASE_URL and AUTH_SECRET are set.\n`
    );

    throw new Error(
      `Invalid environment variables:\n${details}\nCheck your .env file.`
    );
  }

  return parsed.data;
}

export const env = validateServerEnv();
