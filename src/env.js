import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /**
   * Specify your server-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars.
   */
  server: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    NEXTAUTH_SECRET:
      process.env.NODE_ENV === "production"
        ? z.string()
        : z.string().optional(),
    NEXTAUTH_URL: z.preprocess(
      // This makes Vercel deployments not fail if you don't set NEXTAUTH_URL
      // Since NextAuth.js automatically uses the VERCEL_URL if present.
      (str) => process.env.VERCEL_URL ?? str,
      // VERCEL_URL doesn't include `https` so it cant be validated as a URL
      process.env.VERCEL ? z.string() : z.string().url()
    ),
    POSTGRES_PRISMA_URL: z.string().url(),
    POSTGRES_URL_NON_POOLING: z.string().url(),
    GEMINI_API_KEY: z.string(),

    // --- Cobro (Stripe) ---
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    // ID del precio recurrente (price_...) del plan de suscripción.
    STRIPE_PRICE_ID: z.string().optional(),
    STRIPE_CATALOG_PRICE_ID: z.string().optional(),

    // --- Panel del taller ---
    // Token de lectura/escritura del bucket de Vercel Blob (para imágenes).
    BLOB_READ_WRITE_TOKEN: z.string().optional(),
    CATALOG_BLOB_READ_WRITE_TOKEN: z.string().optional(),
    SENT_API_KEY: z.string().optional(),
    SENT_WEBHOOK_SECRET: z.string().optional(),
    SENT_TEMPLATE_REPORT_ID: z.string().optional(),
    SENT_TEMPLATE_QUOTE_ID: z.string().optional(),
    SENT_TEMPLATE_STATUS_ID: z.string().optional(),
    SENT_SANDBOX: z.enum(["true", "false"]).default("true"),
    // Solo para pruebas con un servidor simulado de sent.dm; por defecto https://api.sent.dm
    SENT_API_URL: z.string().url().optional(),
    PUBLIC_APP_URL: z.string().url().optional(),
  },

  /**
   * Specify your client-side environment variables schema here. This way you can ensure the app
   * isn't built with invalid env vars. To expose them to the client, prefix them with
   * `NEXT_PUBLIC_`.
   */
  client: {},

  /**
   * You can't destruct `process.env` as a regular object in the Next.js edge runtimes (e.g.
   * middlewares) or client-side so we need to destruct manually.
   */
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    POSTGRES_PRISMA_URL: process.env.POSTGRES_PRISMA_URL,
    POSTGRES_URL_NON_POOLING: process.env.POSTGRES_URL_NON_POOLING,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_ID: process.env.STRIPE_PRICE_ID,
    STRIPE_CATALOG_PRICE_ID: process.env.STRIPE_CATALOG_PRICE_ID,
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    CATALOG_BLOB_READ_WRITE_TOKEN: process.env.CATALOG_BLOB_READ_WRITE_TOKEN,
    SENT_API_KEY: process.env.SENT_API_KEY,
    SENT_WEBHOOK_SECRET: process.env.SENT_WEBHOOK_SECRET,
    SENT_TEMPLATE_REPORT_ID: process.env.SENT_TEMPLATE_REPORT_ID,
    SENT_TEMPLATE_QUOTE_ID: process.env.SENT_TEMPLATE_QUOTE_ID,
    SENT_TEMPLATE_STATUS_ID: process.env.SENT_TEMPLATE_STATUS_ID,
    SENT_SANDBOX: process.env.SENT_SANDBOX,
    SENT_API_URL: process.env.SENT_API_URL,
    PUBLIC_APP_URL: process.env.PUBLIC_APP_URL,
  },
  /**
   * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially
   * useful for Docker builds.
   */
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  /**
   * Makes it so that empty strings are treated as undefined. `SOME_VAR: z.string()` and
   * `SOME_VAR=''` will throw an error.
   */
  emptyStringAsUndefined: true,
});
