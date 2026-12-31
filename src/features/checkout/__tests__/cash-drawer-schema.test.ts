import { describe, expect, it } from "vitest";
import {
    cashInSchema,
    cashOutSchema,
    closeCashDrawerSchema,
    openCashDrawerSchema,
} from "../schemas/cash-drawer-schema";
import { isOverdueCashDrawerSession } from "../utils/cash-drawer-utils";

describe("cash-drawer-schema", () => {
    it("validates openCashDrawerSchema", () => {
        expect(openCashDrawerSchema.safeParse({ opening_balance: 0 }).success).toBe(true);
        expect(openCashDrawerSchema.safeParse({ opening_balance: 500000, opening_note: "Shift pagi" }).success).toBe(true);
        expect(openCashDrawerSchema.safeParse({ opening_balance: null }).success).toBe(false);
        expect(openCashDrawerSchema.safeParse({ opening_balance: undefined }).success).toBe(false);
        expect(openCashDrawerSchema.safeParse({ opening_balance: -1 }).success).toBe(false);
        expect(openCashDrawerSchema.safeParse({ opening_balance: Number.NaN }).success).toBe(false);
    });

    it("validates cashInSchema with coercion", () => {
        expect(cashInSchema.safeParse({ amount: 50000 }).success).toBe(true);
        expect(cashInSchema.parse({ amount: "25000" }).amount).toBe(25000);
        expect(cashInSchema.safeParse({ amount: 0 }).success).toBe(false);
        expect(cashInSchema.safeParse({ amount: -100 }).success).toBe(false);
    });

    it("validates cashOutSchema requiring positive amount and non-empty note", () => {
        expect(
            cashOutSchema.safeParse({
                amount: 20000,
                note: "Beli lakban",
                expense_category_uid: null,
            }).success
        ).toBe(true);
        expect(cashOutSchema.safeParse({ amount: 20000, note: "" }).success).toBe(false);
        expect(cashOutSchema.safeParse({ amount: 0, note: "Ok" }).success).toBe(false);
    });

    it("validates closeCashDrawerSchema", () => {
        expect(closeCashDrawerSchema.safeParse({ actual_closing_balance: 0 }).success).toBe(true);
        expect(closeCashDrawerSchema.safeParse({ actual_closing_balance: 750000 }).success).toBe(true);
        expect(closeCashDrawerSchema.safeParse({ actual_closing_balance: null }).success).toBe(false);
        expect(closeCashDrawerSchema.safeParse({ actual_closing_balance: -50 }).success).toBe(false);
    });

    it("detects overdue cash drawer sessions opened on an earlier WIB calendar day", () => {
        expect(isOverdueCashDrawerSession("2026-12-31T08:00:00+07:00", "2026-12-31")).toBe(false);
        expect(isOverdueCashDrawerSession("2026-12-30T23:59:59+07:00", "2026-12-31")).toBe(true);
        expect(isOverdueCashDrawerSession("2026-12-30T17:00:00Z", "2026-12-31")).toBe(false);
        expect(isOverdueCashDrawerSession("2026-12-30T16:59:59Z", "2026-12-31")).toBe(true);
        expect(isOverdueCashDrawerSession(null, "2026-12-31")).toBe(false);
        expect(isOverdueCashDrawerSession(undefined, "2026-12-31")).toBe(false);
        expect(isOverdueCashDrawerSession("invalid-date", "2026-12-31")).toBe(false);
    });
});
