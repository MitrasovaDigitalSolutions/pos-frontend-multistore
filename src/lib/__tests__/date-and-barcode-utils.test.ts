import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    endOfDay,
    formatDate,
    formatToISO,
    formatToReadableDate,
    getLastDaysRange,
    getLastMonthRange,
    getThisMonthRange,
    getThisWeekRange,
    getThisYearRange,
    getTodayRange,
    getYesterdayRange,
    parseToDate,
    startOfDay,
    toUTC7String,
} from "../date-utils";
import {
    calculateEan13CheckDigit,
    generateEan13Barcode,
    generateSkuCode,
} from "../barcode-utils";

describe("date-utils & barcode-utils", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-30T03:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("parses and formats dates cleanly including UTC+7 offset", () => {
        expect(parseToDate(null)).toBeNull();
        expect(parseToDate("not-a-date")).toBeNull();
        expect(parseToDate("2026-12-30T03:00:00Z")).toBeInstanceOf(Date);

        expect(toUTC7String("2026-12-30T03:00:00Z")).toBe("2026-12-30T10:00:00.000+07:00");
        expect(toUTC7String("invalid")).toBe("");
        expect(formatToISO("2026-12-30T03:00:00Z")).toBe("2026-12-30");
        expect(formatToReadableDate("2026-12-30T03:00:00Z")).toContain("Desember 2026");
        expect(formatDate(null)).toBe("");

        const sod = startOfDay("2026-12-30T10:25:00Z");
        const eod = endOfDay("2026-12-30T10:25:00Z");
        expect(sod.getHours()).toBe(0);
        expect(sod.getMinutes()).toBe(0);
        expect(eod.getHours()).toBe(23);
        expect(eod.getMinutes()).toBe(59);
    });

    it("computes standard calendar ranges accurately", () => {
        expect(getTodayRange()).toEqual({ from: "2026-12-30", to: "2026-12-30" });
        expect(getYesterdayRange()).toEqual({ from: "2026-12-29", to: "2026-12-29" });
        expect(getThisWeekRange()).toEqual({ from: "2026-12-28", to: "2026-12-30" });
        expect(getThisMonthRange()).toEqual({ from: "2026-12-01", to: "2026-12-30" });
        expect(getThisYearRange()).toEqual({ from: "2026-01-01", to: "2026-12-30" });
        expect(getLastMonthRange()).toEqual({ from: "2026-11-01", to: "2026-11-30" });
        expect(getLastDaysRange(7)).toEqual({ from: "2026-12-24", to: "2026-12-30" });
    });

    it("calculates EAN-13 check digits and generates valid barcodes/SKUs", () => {
        expect(calculateEan13CheckDigit("400638133393")).toBe(1);
        expect(calculateEan13CheckDigit("590123412345")).toBe(7);

        const generated = generateEan13Barcode("25");
        expect(generated).toMatch(/^25\d{11}$/);
        expect(calculateEan13CheckDigit(generated.slice(0, 12))).toBe(Number(generated[12]));

        const sku = generateSkuCode("POS");
        expect(sku).toMatch(/^POS2612-[A-Z2-9]{4}$/);
    });
});
