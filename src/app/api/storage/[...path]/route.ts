import { NextResponse } from "next/server";
import { getServerApiUrl } from "@/lib/server-api-url";

export const dynamic = "force-dynamic";

interface RouteContext {
    params: Promise<{ path: string[] }>;
}

/**
 * Runtime image/storage proxy so a single Docker image can serve storage
 * assets from any client's backend without baking NEXT_PUBLIC_API_URL at build time.
 */
export async function GET(_req: Request, context: RouteContext) {
    const { path } = await context.params;

    if (
        !Array.isArray(path) ||
        path.length === 0 ||
        path.some((seg) => !seg || seg.includes("..") || seg.includes("\\"))
    ) {
        return NextResponse.json({ message: "Invalid storage path." }, { status: 400 });
    }

    const backendUrl = getServerApiUrl();
    if (!backendUrl) {
        return NextResponse.json(
            { message: "Backend API URL is not configured." },
            { status: 500 },
        );
    }

    const targetUrl = `${backendUrl}/storage/${path
        .map((seg) => encodeURIComponent(seg))
        .join("/")}`;

    try {
        const res = await fetch(targetUrl, {
            signal: AbortSignal.timeout(15_000),
        });

        if (!res.ok) {
            return new NextResponse(null, { status: res.status });
        }

        const headers = new Headers();
        const contentType = res.headers.get("Content-Type");
        if (contentType) {
            headers.set("Content-Type", contentType);
        }
        headers.set(
            "Cache-Control",
            "public, max-age=86400, stale-while-revalidate=604800",
        );

        return new NextResponse(res.body, {
            status: res.status,
            headers,
        });
    } catch {
        return NextResponse.json(
            { message: "Failed to fetch storage asset." },
            { status: 502 },
        );
    }
}
