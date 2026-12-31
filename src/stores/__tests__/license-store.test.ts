import { beforeEach, describe, expect, it } from "vitest";
import { useLicenseStore } from "../license-store";
import type { LicenseStatus } from "@/features/license/types";

function makeLicense(overrides: Partial<LicenseStatus> = {}): LicenseStatus {
    return {
        has_license: true,
        license_key: "POS-TEST-KEY-1234",
        subscription_type: "annual",
        instance_name: "Test Store",
        domain_instance: "test.local",
        status: "active",
        can_operate: true,
        is_grace_period: false,
        grace_days_remaining: 0,
        days_remaining: 180,
        expires_at: "2099-12-31T00:00:00Z",
        business_type: "confectionery",
        active_addons: ["Production", "ACCOUNTING", "Multi_Store"],
        last_synced_at: "2026-12-30T00:00:00Z",
        ...overrides,
    };
}

describe("useLicenseStore", () => {
    beforeEach(() => {
        useLicenseStore.getState().clearLicense();
    });

    it("normalizes active_addons to lowercase and updates businessType helpers", () => {
        useLicenseStore.getState().setLicenseStatus(makeLicense());
        const state = useLicenseStore.getState();

        expect(state.getActiveAddons()).toEqual(["production", "accounting", "multi_store"]);
        expect(state.getBusinessType()).toBe("confectionery");
        expect(state.isConfectionery()).toBe(true);
        expect(state.isRetail()).toBe(false);
        expect(state.isPharmacy()).toBe(false);
        expect(state.hasAddon("PRODUCTION")).toBe(true);
        expect(state.hasAddon("accounting")).toBe(true);
        expect(state.hasAllAddons(["production", "MULTI_STORE"])).toBe(true);
        expect(state.hasAllAddons(["production", "assets"])).toBe(false);
        expect(state.hasAnyAddon(["assets", "accounting"])).toBe(true);
        expect(state.hasAnyAddon(["assets", "debts"])).toBe(false);
    });

    it("allows addons and operation during grace_period when can_operate is true", () => {
        useLicenseStore.getState().setLicenseStatus(
            makeLicense({
                status: "grace_period",
                is_grace_period: true,
                can_operate: true,
                grace_days_remaining: 5,
                business_type: "pharmacy",
            })
        );
        const state = useLicenseStore.getState();

        expect(state.canOperate()).toBe(true);
        expect(state.isOperable()).toBe(true);
        expect(state.isPharmacy()).toBe(true);
        expect(state.hasAddon("production")).toBe(true);
    });

    it("blocks addons and operation when license is null, expired, suspended, not_activated, or can_operate is false", () => {
        expect(useLicenseStore.getState().canOperate()).toBe(false);
        expect(useLicenseStore.getState().hasAddon("production")).toBe(false);

        const blockedStates: Array<Partial<LicenseStatus>> = [
            { status: "expired", can_operate: false, is_grace_period: false },
            { status: "suspended", can_operate: false, is_grace_period: false },
            { status: "not_activated", can_operate: false, is_grace_period: false },
            { status: "active", can_operate: false, is_grace_period: false },
            { status: "expired", can_operate: true, is_grace_period: false },
        ];

        for (const patch of blockedStates) {
            useLicenseStore.getState().setLicenseStatus(makeLicense(patch));
            expect(useLicenseStore.getState().canOperate()).toBe(false);
            expect(useLicenseStore.getState().isOperable()).toBe(false);
            expect(useLicenseStore.getState().hasAddon("production")).toBe(false);
        }
    });

    it("resets back to retail defaults on clearLicense", () => {
        useLicenseStore.getState().setLicenseStatus(makeLicense({ business_type: "pharmacy" }));
        useLicenseStore.getState().clearLicense();

        const state = useLicenseStore.getState();
        expect(state.licenseStatus).toBeNull();
        expect(state.lastSyncedAt).toBeNull();
        expect(state.businessType).toBe("retail");
        expect(state.isRetail()).toBe(true);
        expect(state.getActiveAddons()).toEqual([]);
    });
});
