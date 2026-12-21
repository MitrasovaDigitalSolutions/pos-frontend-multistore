import { z } from "zod";

// ─── Environment Variable Schema ────────────────────────────────────────────

const envSchema = z
    .object({
        // API (prefer runtime API_URL for multi-client Docker; fallback to NEXT_PUBLIC_API_URL)
        API_URL: z.string().url("API_URL must be a valid URL").optional(),
        NEXT_PUBLIC_API_URL: z
            .string()
            .url("NEXT_PUBLIC_API_URL must be a valid URL")
            .optional(),

        // NextAuth
        NEXTAUTH_SECRET: z
            .string()
            .min(8, "NEXTAUTH_SECRET must be at least 8 characters"),
        NEXTAUTH_URL: z.url().optional(),

        // Node
        NODE_ENV: z
            .enum(["development", "production", "test"])
            .default("development"),
    })
    .refine((data) => Boolean(data.API_URL || data.NEXT_PUBLIC_API_URL), {
        message: "Either API_URL or NEXT_PUBLIC_API_URL must be set",
        path: ["API_URL"],
    });

// ─── Validate & Export ──────────────────────────────────────────────────────

function validateEnv() {
    const parsed = envSchema.safeParse({
        API_URL: process.env.API_URL || undefined,
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
        NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
        NEXTAUTH_URL: process.env.NEXTAUTH_URL,
        NODE_ENV: process.env.NODE_ENV,
    });

    if (!parsed.success) {
        console.error(
            "❌ Invalid environment variables:",
            JSON.stringify(parsed.error.flatten().fieldErrors, null, 2),
        );
        throw new Error("Invalid environment variables. Check server logs.");
    }

    return parsed.data;
}

export const env = validateEnv();
