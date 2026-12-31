import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LicenseStatus } from "../types";
import { getLicenseTimeMetrics } from "../utils/license-time";

function makeLicense(overrides: Partial<LicenseStatus> = {}): LicenseStatus {
    return {
        has_license: true,
        license_key: "POS-TEST-KEY-1234",
        instance_name: "Test Store",
        domain_instance: "test.local",
        last_synced_at: "2026-12-30T00:00:00Z",
        status: "active",
        can_operate: true,
        is_grace_period: false,
        grace_days_remaining: 0,
        days_remaining: 30,
        expires_at: "2027-01-29T10:00:00Z",
        subscription_type: "monthly",
        business_type: "retail",
        active_addons: [],
        ...overrides,
    };
}

describe("license-time", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-30T10:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("handles null/undefined license", () => {
        expect(getLicenseTimeMetrics(null)).toMatchObject({
            isExpired: true,
            effectiveDays: 0,
            urgencyLevel: "expired",
            timeRemainingLabel: "Tidak Ada Lisensi",
        });
    });

    it("handles lifetime license active vs suspended", () => {
        expect(getLicenseTimeMetrics(makeLicense({ expires_at: null }))).toMatchObject({
            isExpired: false,
            effectiveDays: 999,
            progressPercent: 100,
            timeRemainingLabel: "Permanen",
            urgencyLevel: "healthy",
        });

        expect(
            getLicenseTimeMetrics(makeLicense({ expires_at: null, status: "suspended", can_operate: false }))
        ).toMatchObject({
            isExpired: true,
            timeRemainingLabel: "Ditangguhkan",
            urgencyLevel: "critical",
        });
    });

    it("handles expired, suspended, and past expiry with can_operate false", () => {
        expect(
            getLicenseTimeMetrics(makeLicense({ status: "expired", can_operate: false }))
        ).toMatchObject({ isExpired: true, urgencyLevel: "expired", timeRemainingLabel: "Kedaluwarsa" });

        expect(
            getLicenseTimeMetrics(makeLicense({ status: "suspended", can_operate: false }))
        ).toMatchObject({ isExpired: true, urgencyLevel: "expired" });

        expect(
            getLicenseTimeMetrics(
                makeLicense({
                    status: "active",
                    can_operate: false,
                    is_grace_period: false,
                    expires_at: "2026-12-29T00:00:00Z",
                })
            )
        ).toMatchObject({ isExpired: true, urgencyLevel: "expired" });
    });

    it("formats grace_period safely including missing/null grace_days_remaining", () => {
        const withDays = getLicenseTimeMetrics(
            makeLicense({
                status: "grace_period",
                is_grace_period: true,
                can_operate: true,
                grace_days_remaining: 5,
            })
        );
        expect(withDays.isExpired).toBe(false);
        expect(withDays.effectiveDays).toBe(5);
        expect(withDays.hoursRemaining).toBe(120);
        expect(withDays.timeRemainingLabel).toBe("Masa Tenggang (5 Hari)");
        expect(withDays.urgencyLevel).toBe("critical");

        const withUndefined = getLicenseTimeMetrics(
            makeLicense({
                status: "grace_period",
                is_grace_period: true,
                can_operate: true,
                grace_days_remaining: undefined as unknown as number,
            })
        );
        expect(withUndefined.timeRemainingLabel).not.toContain("undefined");
        expect(withUndefined.timeRemainingLabel).not.toContain("null");
        expect(withUndefined.timeRemainingLabel).toBe("Masa Tenggang (0 Hari)");
        expect(withUndefined.effectiveDays).toBe(0);
    });

    it("normalizes last-day (<24h) backend days_remaining=0 to effectiveDays=1 critical", () => {
        const metrics = getLicenseTimeMetrics(
            makeLicense({
                expires_at: "2026-12-30T20:00:00Z", // 10 hours later
                days_remaining: 0,
                status: "active",
                can_operate: true,
            })
        );
        expect(metrics.isExpired).toBe(false);
        expect(metrics.isLastDay).toBe(true);
        expect(metrics.effectiveDays).toBe(1);
        expect(metrics.hoursRemaining).toBe(10);
        expect(metrics.urgencyLevel).toBe("critical");
        expect(metrics.timeRemainingLabel).toBe("1 Hari");
        expect(metrics.timeRemainingDescription).toBe("Tersisa ~10 jam");
        expect(metrics.progressPercent).toBeGreaterThanOrEqual(3);
    });

    it("classifies warning (<=3 days) and healthy (>3 days) with clamped progress", () => {
        const warning = getLicenseTimeMetrics(
            makeLicense({ expires_at: "2027-01-01T10:00:00Z", days_remaining: 2 })
        );
        expect(warning.urgencyLevel).toBe("warning");
        expect(warning.effectiveDays).toBe(2);

        const healthyAnnual = getLicenseTimeMetrics(
            makeLicense({
                expires_at: "2027-12-30T10:00:00Z",
                days_remaining: 365,
                subscription_type: "annual",
            })
        );
        expect(healthyAnnual.urgencyLevel).toBe("healthy");
        expect(healthyAnnual.progressPercent).toBe(100);

        const healthyClampedLow = getLicenseTimeMetrics(
            makeLicense({
                expires_at: "2027-01-04T10:00:00Z",
                days_remaining: 5,
                subscription_type: "annual",
            })
        );
        expect(healthyClampedLow.progressPercent).toBeGreaterThanOrEqual(3);
    });
});
