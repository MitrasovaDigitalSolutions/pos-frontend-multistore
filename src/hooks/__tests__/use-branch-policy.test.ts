import { describe, expect, it } from "vitest";
import {
    BRANCH_POLICY_DEFAULTS,
    isBranchPolicyAllowed,
    type BranchPolicyKey,
} from "../use-branch-policy";
import { storeSettingsSchema } from "@/features/settings/schemas/settings-schema";

const ALL_KEYS = Object.keys(BRANCH_POLICY_DEFAULTS) as BranchPolicyKey[];

describe("isBranchPolicyAllowed", () => {
    it("always allows every policy for central HQ store even when explicitly disabled", () => {
        const disabledSettings: Record<string, string | boolean> = {};
        for (const key of ALL_KEYS) {
            disabledSettings[key] = "false";
        }
        for (const key of ALL_KEYS) {
            expect(isBranchPolicyAllowed(key, disabledSettings, true)).toBe(true);
            expect(isBranchPolicyAllowed(key, { [key]: false }, true)).toBe(true);
            expect(isBranchPolicyAllowed(key, {}, true)).toBe(true);
        }
    });

    it("evaluates boolean and string values strictly for branch stores", () => {
        for (const key of ALL_KEYS) {
            expect(isBranchPolicyAllowed(key, { [key]: true }, false)).toBe(true);
            expect(isBranchPolicyAllowed(key, { [key]: "true" }, false)).toBe(true);
            expect(isBranchPolicyAllowed(key, { [key]: false }, false)).toBe(false);
            expect(isBranchPolicyAllowed(key, { [key]: "false" }, false)).toBe(false);
            expect(isBranchPolicyAllowed(key, { [key]: "1" }, false)).toBe(false);
            expect(isBranchPolicyAllowed(key, { [key]: "" }, false)).toBe(false);
        }
    });

    it("falls back to BRANCH_POLICY_DEFAULTS when setting is undefined or null", () => {
        for (const key of ALL_KEYS) {
            expect(isBranchPolicyAllowed(key, {}, false)).toBe(BRANCH_POLICY_DEFAULTS[key]);
            expect(isBranchPolicyAllowed(key, { [key]: undefined }, false)).toBe(
                BRANCH_POLICY_DEFAULTS[key]
            );
            expect(isBranchPolicyAllowed(key, { [key]: null }, false)).toBe(
                BRANCH_POLICY_DEFAULTS[key]
            );
        }
    });

    it("keeps storeSettingsSchema defaults synchronized with BRANCH_POLICY_DEFAULTS", () => {
        const parsed = storeSettingsSchema.parse({
            app_name: "Toko Test",
            app_address: "Jl. Test No. 1",
            tax_rate_ppn: 11,
            point_rate: 1000,
        });

        for (const key of ALL_KEYS) {
            const schemaDefaultBool = parsed[key] === "true";
            expect(schemaDefaultBool).toBe(BRANCH_POLICY_DEFAULTS[key]);
        }
    });
});
