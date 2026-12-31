import { describe, expect, it } from "vitest";
import { evaluateLicenseRouteAccess } from "../components/license-admin-guard";

describe("evaluateLicenseRouteAccess", () => {
    it("redirects inactive, expired, and suspended licenses to /licenses", () => {
        for (const status of ["expired", "suspended", "not_activated"]) {
            const res = evaluateLicenseRouteAccess("/admin", {
                status,
                can_operate: false,
                is_grace_period: false,
                business_type: "retail",
                active_addons: ["accounting"],
            });
            expect(res.allowed).toBe(false);
            if (!res.allowed) {
                expect(res.redirectTo).toBe("/licenses");
            }
        }
    });

    it("allows grace period access when can_operate is true", () => {
        const res = evaluateLicenseRouteAccess("/admin/accounting/coa", {
            status: "grace_period",
            can_operate: true,
            is_grace_period: true,
            business_type: "retail",
            active_addons: ["ACCOUNTING"],
        });
        expect(res).toEqual({ allowed: true });
    });

    it("allows retail with production addon on /admin/manufacturing/production", () => {
        const res = evaluateLicenseRouteAccess("/admin/manufacturing/production", {
            status: "active",
            can_operate: true,
            is_grace_period: false,
            business_type: "retail",
            active_addons: ["production"],
        });
        expect(res).toEqual({ allowed: true });
    });

    it("blocks pharmacy routes for retail/confectionery and allows them for pharmacy", () => {
        for (const route of ["/admin/pharmacy/templates", "/checkout/compounding/create"]) {
            const blocked = evaluateLicenseRouteAccess(route, {
                status: "active",
                can_operate: true,
                is_grace_period: false,
                business_type: "retail",
                active_addons: ["production"],
            });
            expect(blocked.allowed).toBe(false);
            if (!blocked.allowed) expect(blocked.redirectTo).toBe("/admin");

            const allowed = evaluateLicenseRouteAccess(route, {
                status: "active",
                can_operate: true,
                is_grace_period: false,
                business_type: "pharmacy",
                active_addons: [],
            });
            expect(allowed).toEqual({ allowed: true });
        }
    });

    it("restricts consignment to confectionery preset with consignment addon", () => {
        const wrongPreset = evaluateLicenseRouteAccess("/admin/consignment", {
            status: "active",
            can_operate: true,
            is_grace_period: false,
            business_type: "retail",
            active_addons: ["consignment"],
        });
        expect(wrongPreset.allowed).toBe(false);

        const ok = evaluateLicenseRouteAccess("/admin/consignment/create", {
            status: "active",
            can_operate: true,
            is_grace_period: false,
            business_type: "confectionery",
            active_addons: ["consignment"],
        });
        expect(ok).toEqual({ allowed: true });
    });

    it("blocks unsubscribed addon routes and redirects to /admin", () => {
        const res = evaluateLicenseRouteAccess("/admin/accounting/journals", {
            status: "active",
            can_operate: true,
            is_grace_period: false,
            business_type: "retail",
            active_addons: ["reports"],
        });
        expect(res.allowed).toBe(false);
        if (!res.allowed) {
            expect(res.redirectTo).toBe("/admin");
            expect(res.message).toContain("Akuntansi");
        }
    });
});
