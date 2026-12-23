import { z } from "zod";

/**
 * Public environment variables — safe to expose to the browser.
 * Only variables prefixed with NEXT_PUBLIC_ belong here.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(""),
});

/**
 * Server-only environment variables — never import these into client components.
 */
const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().optional().default(""),
  YOUTUBE_API_KEY: z.string().optional().default(""),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default(""),
  AI_ENABLED: z.enum(["true", "false"]).optional().default("false"),
  MOCK_MODE: z.enum(["true", "false"]).optional().default("true"),
});

export function getPublicEnv() {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  });
}

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return serverEnvSchema.parse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? "",
    YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY ?? "",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
    GEMINI_MODEL: process.env.GEMINI_MODEL ?? "",
    AI_ENABLED: process.env.AI_ENABLED ?? "false",
    MOCK_MODE: process.env.MOCK_MODE ?? "true",
  });
}

/**
 * When true, the whole app runs with sample data and no external API keys.
 * Defaults to true locally so beginners can run the app immediately.
 * Must be explicitly set to "false" in production.
 */
export function isMockMode(): boolean {
  return (process.env.MOCK_MODE ?? "true").toLowerCase() === "true";
}

/**
 * Global kill switch for AI features (also enforces 18+ confirmation per user).
 */
export function isAiEnabled(): boolean {
  if (typeof window !== "undefined") {
    throw new Error("isAiEnabled() must only be called on the server.");
  }
  return (process.env.AI_ENABLED ?? "false").toLowerCase() === "true";
}

/**
 * Returns true when real Supabase public credentials are configured.
 */
export function hasSupabaseConfig(): boolean {
  const pub = getPublicEnv();
  return Boolean(
    pub.NEXT_PUBLIC_SUPABASE_URL && pub.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
