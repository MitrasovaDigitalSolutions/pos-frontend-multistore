/**
 * Resolves the Laravel backend base URL at runtime (without trailing slash).
 * Prefers server-only `API_URL` so a single Docker image can serve multiple
 * clients with different `.env` files, while falling back to
 * `NEXT_PUBLIC_API_URL` for local development and Vercel deployments.
 */
export function getServerApiUrl(): string {
    return (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "").replace(
        /\/+$/,
        "",
    );
}
