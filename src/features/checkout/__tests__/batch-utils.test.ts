import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductBatchInfo } from "@/features/master/products/types";
import {
    allocateFefoBatches,
    deductBatchesFefo,
    formatShortBatchNumber,
    getBatchExpiredDate,
    getBatchExpiryMeta,
    getBatchStock,
    getBatchUid,
    getPrimaryFefoBatch,
    getSortedFefoBatches,
} from "../utils/batch-utils";

function makeBatch(overrides: Partial<ProductBatchInfo> = {}): ProductBatchInfo {
    return {
        batch_uid: "b-1",
        batch_number: "BTH-20261201-94BF",
        current_stock: 10,
        qty_batch: 10,
        expired_date: "2027-06-01",
        tanggal_terima: "2026-12-01",
        ...overrides,
    };
}

describe("batch-utils (FEFO allocation & expiry)", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-30T10:00:00Z"));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("resolves uid, stock, and expiredDate fallback chains safely", () => {
        expect(getBatchUid(makeBatch({ batch_uid: "u1", id_batch: "u2", uid: "u3" }))).toBe("u1");
        expect(getBatchUid(makeBatch({ batch_uid: undefined, id_batch: "u2", uid: "u3" }))).toBe("u2");
        expect(getBatchUid(makeBatch({ batch_uid: undefined, id_batch: undefined, uid: "u3" }))).toBe("u3");
        expect(
            getBatchUid(makeBatch({ batch_uid: undefined, id_batch: undefined, uid: undefined, batch_number: "BN-9" }))
        ).toBe("BN-9");

        expect(getBatchStock(makeBatch({ current_stock: 5, qty_batch: 9 }))).toBe(5);
        expect(getBatchStock(makeBatch({ current_stock: undefined, qty_batch: 9 }))).toBe(9);
        expect(getBatchStock(makeBatch({ current_stock: -3 }))).toBe(0);
        expect(getBatchStock(makeBatch({ current_stock: Number.NaN }))).toBe(0);

        expect(getBatchExpiredDate(makeBatch({ expired_date: "2027-01-01", tanggal_kedaluarsa: "2027-02-02" }))).toBe(
            "2027-01-01"
        );
        expect(getBatchExpiredDate(makeBatch({ expired_date: undefined, tanggal_kedaluarsa: "2027-02-02" }))).toBe(
            "2027-02-02"
        );
        expect(getBatchExpiredDate(makeBatch({ expired_date: undefined, tanggal_kedaluarsa: undefined }))).toBeNull();
    });

    it("formats short batch numbers cleanly", () => {
        expect(formatShortBatchNumber("BTH-20261201-94BF")).toBe("#94BF");
        expect(formatShortBatchNumber("SUPPLIER-LOT-2026-XYZ9")).toBe("#XYZ9");
        expect(formatShortBatchNumber("ABC123")).toBe("#ABC123");
        expect(formatShortBatchNumber("#ALREADY")).toBe("#ALREADY");
        expect(formatShortBatchNumber(null)).toBe("-");
        expect(formatShortBatchNumber("")).toBe("-");
    });

    it("sorts active batches by FEFO (earliest expiry, null expiry last, tanggal_terima tie-breaker)", () => {
        const input = [
            makeBatch({ batch_uid: "zero", current_stock: 0, expired_date: "2026-12-31" }),
            makeBatch({ batch_uid: "no-exp-late", expired_date: undefined, tanggal_terima: "2026-12-10" }),
            makeBatch({ batch_uid: "exp-late", expired_date: "2027-09-01" }),
            makeBatch({ batch_uid: "exp-early-2", expired_date: "2027-01-15", tanggal_terima: "2026-11-20" }),
            makeBatch({ batch_uid: "exp-early-1", expired_date: "2027-01-15", tanggal_terima: "2026-11-01" }),
            makeBatch({ batch_uid: "no-exp-early", expired_date: undefined, tanggal_terima: "2026-10-01" }),
        ];
        const sorted = getSortedFefoBatches(input);
        expect(sorted.map((b) => b.batch_uid)).toEqual([
            "exp-early-1",
            "exp-early-2",
            "exp-late",
            "no-exp-early",
            "no-exp-late",
        ]);
        expect(getPrimaryFefoBatch(input)?.batch_uid).toBe("exp-early-1");
        expect(getPrimaryFefoBatch([])).toBeNull();
        // Does not mutate input array
        expect(input[0].batch_uid).toBe("zero");
    });

    it("allocates across multiple batches with 4-decimal precision and reports unallocatedQty", () => {
        const batches = [
            makeBatch({ batch_uid: "b1", batch_number: "BTH-20261201-AAAA", current_stock: 2.5, expired_date: "2027-01-10" }),
            makeBatch({ batch_uid: "b2", batch_number: "BTH-20261201-BBBB", current_stock: 3, expired_date: "2027-02-10" }),
            makeBatch({ batch_uid: "b3", batch_number: "BTH-20261201-CCCC", current_stock: 4, expired_date: "2027-03-10" }),
        ];

        const exact = allocateFefoBatches(batches, 4.3333);
        expect(exact.unallocatedQty).toBe(0);
        expect(exact.allocations).toHaveLength(2);
        expect(exact.allocations[0]).toMatchObject({ batchUid: "b1", allocatedQty: 2.5 });
        expect(exact.allocations[1]).toMatchObject({ batchUid: "b2", allocatedQty: 1.8333 });

        const short = allocateFefoBatches(batches, 12);
        expect(short.allocations).toHaveLength(3);
        expect(short.unallocatedQty).toBe(2.5);

        expect(allocateFefoBatches(batches, 0)).toEqual({ allocations: [], unallocatedQty: 0 });
    });

    it("deducts batches FEFO and removes fully depleted batches", () => {
        const batches = [
            makeBatch({ batch_uid: "b1", current_stock: 5, qty_batch: 5, expired_date: "2027-01-10" }),
            makeBatch({ batch_uid: "b2", current_stock: 8, qty_batch: 8, expired_date: "2027-05-10" }),
        ];
        const remaining = deductBatchesFefo(batches, 7);
        expect(remaining).toHaveLength(1);
        expect(remaining?.[0].batch_uid).toBe("b2");
        expect(remaining?.[0].current_stock).toBe(6);
        expect(remaining?.[0].qty_batch).toBe(6);

        expect(deductBatchesFefo(undefined, 5)).toBeUndefined();
        expect(deductBatchesFefo([], 5)).toEqual([]);
    });

    it("classifies expiry statuses accurately", () => {
        expect(getBatchExpiryMeta(null).status).toBe("none");
        expect(getBatchExpiryMeta("not-a-date").status).toBe("none");
        expect(getBatchExpiryMeta("2026-12-29").status).toBe("expired");
        expect(getBatchExpiryMeta("2027-01-15").status).toBe("danger");
        expect(getBatchExpiryMeta("2027-02-20").status).toBe("warning");
        expect(getBatchExpiryMeta("2027-12-30").status).toBe("safe");
    });
});
