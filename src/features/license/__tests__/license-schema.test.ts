import { describe, expect, it } from "vitest";
import { activateLicenseSchema, orderLicenseSchema } from "../schemas/license-schema";

describe("license schemas", () => {
    describe("activateLicenseSchema", () => {
        it("accepts valid license key and trims whitespace", () => {
            const parsed = activateLicenseSchema.parse({
                license_key: "  POS-KEY-12345  ",
                instance_name: "",
            });
            expect(parsed.license_key).toBe("POS-KEY-12345");
            expect(parsed.instance_name).toBe("");
        });

        it("rejects keys shorter than 6 or longer than 64 characters", () => {
            expect(activateLicenseSchema.safeParse({ license_key: "12345" }).success).toBe(false);
            expect(
                activateLicenseSchema.safeParse({ license_key: "A".repeat(65) }).success
            ).toBe(false);
        });

        it("rejects instance_name longer than 100 characters", () => {
            expect(
                activateLicenseSchema.safeParse({
                    license_key: "VALID-KEY-123",
                    instance_name: "X".repeat(101),
                }).success
            ).toBe(false);
        });
    });

    describe("orderLicenseSchema", () => {
        it("accepts valid monthly and annual orders with mixed addons", () => {
            const res = orderLicenseSchema.safeParse({
                billing_period: "annual",
                addons: ["accounting", { id: "assets", custom_days: 30 }],
                include_base_product: true,
                server_package_id: "srv-pro",
            });
            expect(res.success).toBe(true);
        });

        it("rejects invalid billing_period and missing server_package_id when include_base_product is true", () => {
            expect(
                orderLicenseSchema.safeParse({ billing_period: "weekly" }).success
            ).toBe(false);

            const missingServer = orderLicenseSchema.safeParse({
                billing_period: "monthly",
                include_base_product: true,
                server_package_id: "   ",
            });
            expect(missingServer.success).toBe(false);
            if (!missingServer.success) {
                expect(missingServer.error.issues[0].path).toEqual(["server_package_id"]);
            }
        });

        it("rejects non-positive or non-integer custom_days", () => {
            expect(
                orderLicenseSchema.safeParse({
                    billing_period: "monthly",
                    custom_days: 0,
                }).success
            ).toBe(false);
            expect(
                orderLicenseSchema.safeParse({
                    billing_period: "monthly",
                    custom_days: 12.5,
                }).success
            ).toBe(false);
        });
    });
});
