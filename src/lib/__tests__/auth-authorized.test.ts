import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import type { Session } from "next-auth";

vi.mock("next-auth", () => {
    class CredentialsSignin extends Error {
        code?: string;
    }
    return { CredentialsSignin };
});

vi.mock("next-auth/providers/credentials", () => ({
    default: (config: unknown) => config,
}));

import authConfig from "../auth.config";

type AuthorizedArgs = Parameters<NonNullable<typeof authConfig.callbacks.authorized>>[0];

function callAuthorized(pathname: string, session: (Session & { error?: string }) | null) {
    const url = new URL(`http://localhost:3100${pathname}`);
    const request = { nextUrl: url } as unknown as NextRequest;
    return authConfig.callbacks.authorized({
        auth: session,
        request,
    } as AuthorizedArgs);
}

function makeSession(roles: string[], error?: "RefreshTokenError"): Session & { error?: string } {
    return {
        user: {
            uid: "u-1",
            name: "Test User",
            username: "test_user",
            email: "test@example.com",
            roles,
            permissions: [],
            stores: [],
        } as unknown as Session["user"],
        accessToken: "tok",
        expires: "2099-01-01T00:00:00Z",
        ...(error ? { error } : {}),
    };
}

describe("authConfig.callbacks.authorized (Regression W1-B6)", () => {
    it("redirects unauthenticated protected routes explicitly via Response (never boolean false)", () => {
        for (const path of ["/admin", "/checkout", "/admin/users", "/licenses"]) {
            const result = callAuthorized(path, null);
            expect(result).toBeInstanceOf(Response);
            const location = (result as Response).headers.get("Location");
            expect(location).toContain("/login");
            expect(location).toContain("callbackUrl=");
        }
    });

    it("redirects sessions with RefreshTokenError back to /login", () => {
        const result = callAuthorized("/admin", makeSession(["admin"], "RefreshTokenError"));
        expect(result).toBeInstanceOf(Response);
        expect((result as Response).headers.get("Location")).toContain("/login");
    });

    it("allows public routes and /api/* handlers without session", () => {
        for (const path of [
            "/login",
            "/api/auth/session",
            "/api/proxy/v1/license/status",
            "/api/storage/logo.png",
        ]) {
            expect(callAuthorized(path, null)).toBe(true);
        }
    });

    it("enforces role redirects for kasir and admin", () => {
        const kasirAdmin = callAuthorized("/admin", makeSession(["kasir"]));
        expect(kasirAdmin).toBeInstanceOf(Response);
        expect((kasirAdmin as Response).headers.get("Location")).toContain("/unauthorized");

        const kasirLogin = callAuthorized("/login", makeSession(["kasir"]));
        expect(kasirLogin).toBeInstanceOf(Response);
        expect((kasirLogin as Response).headers.get("Location")).toContain("/checkout");

        expect(callAuthorized("/checkout", makeSession(["kasir"]))).toBe(true);

        const adminLogin = callAuthorized("/login", makeSession(["admin"]));
        expect(adminLogin).toBeInstanceOf(Response);
        expect((adminLogin as Response).headers.get("Location")).toContain("/admin");

        expect(callAuthorized("/admin", makeSession(["admin"]))).toBe(true);
    });
});
