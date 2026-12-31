import { describe, expect, it } from "vitest";
import { coaSchema } from "../schemas/coa-schema";
import { coaCounterpartMappingSchema } from "../schemas/counterpart-mapping-schema";
import { manualJournalSchema } from "../schemas/manual-journal-schema";
import { getItemSubtotal, resolveItemValues } from "../components/balance-sheet/balance-sheet-tree-utils";
import type { BalanceSheetItem } from "../types";

describe("Wave 6 — Accounting Schemas & Balance Sheet Tree Utils", () => {
    it("W6-B4: coaSchema rejects whitespace-only kode/nama and trims keterangan", () => {
        expect(
            coaSchema.safeParse({ kode: "   ", nama: "Kas", tipe: "asset", is_active: true }).success
        ).toBe(false);
        expect(
            coaSchema.safeParse({ kode: "1-1100", nama: "   ", tipe: "asset", is_active: true }).success
        ).toBe(false);
        const parsed = coaSchema.parse({
            kode: " 1-1100 ",
            nama: " Kas Kecil ",
            tipe: "asset",
            is_active: true,
            keterangan: "   ",
        });
        expect(parsed.kode).toBe("1-1100");
        expect(parsed.nama).toBe("Kas Kecil");
        expect(parsed.keterangan).toBeNull();
    });

    it("W6-B4: coaCounterpartMappingSchema blocks self-pairing and trims keterangan", () => {
        expect(
            coaCounterpartMappingSchema.safeParse({
                coa_uid: "coa-1",
                counterpart_coa_uid: "coa-1",
            }).success
        ).toBe(false);
        const valid = coaCounterpartMappingSchema.parse({
            coa_uid: "coa-1",
            counterpart_coa_uid: "coa-2",
            keterangan: "  ",
        });
        expect(valid.keterangan).toBeNull();
    });

    it("W6-B2: manualJournalSchema rejects whitespace description and same-line Debit+Credit", () => {
        expect(
            manualJournalSchema.safeParse({
                transaction_date: "2026-12-30",
                description: "   ",
                status: "draft",
                lines: [
                    { chart_of_account_uid: "a", description: "", debit: 1000, credit: 0 },
                    { chart_of_account_uid: "b", description: "", debit: 0, credit: 1000 },
                ],
            }).success
        ).toBe(false);

        const bothDC = manualJournalSchema.safeParse({
            transaction_date: "2026-12-30",
            description: "Test double DC",
            status: "draft",
            lines: [
                { chart_of_account_uid: "a", description: "", debit: 1000, credit: 1000 },
                { chart_of_account_uid: "b", description: "", debit: 0, credit: 1000 },
            ],
        });
        expect(bothDC.success).toBe(false);
    });

    it("W6-B2: manualJournalSchema enforces balance tolerance <= 0.01 on posted only", () => {
        const unbalancedDraft = manualJournalSchema.safeParse({
            transaction_date: "2026-12-30",
            description: "Draft bebas",
            status: "draft",
            lines: [
                { chart_of_account_uid: "a", description: "", debit: 10000, credit: 0 },
                { chart_of_account_uid: "b", description: "", debit: 0, credit: 5000 },
            ],
        });
        expect(unbalancedDraft.success).toBe(true);

        const nearBalancedPosted = manualJournalSchema.safeParse({
            transaction_date: "2026-12-30",
            description: "Tolerance check",
            status: "posted",
            lines: [
                { chart_of_account_uid: "a", description: "", debit: 10000.005, credit: 0 },
                { chart_of_account_uid: "b", description: "", debit: 0, credit: 10000 },
            ],
        });
        expect(nearBalancedPosted.success).toBe(true);

        const unbalancedPosted = manualJournalSchema.safeParse({
            transaction_date: "2026-12-30",
            description: "Unbalanced",
            status: "posted",
            lines: [
                { chart_of_account_uid: "a", description: "", debit: 10000.05, credit: 0 },
                { chart_of_account_uid: "b", description: "", debit: 0, credit: 10000 },
            ],
        });
        expect(unbalancedPosted.success).toBe(false);
    });

    it("W6-B4: getItemSubtotal does not double-count parent with pre-aggregated amount", () => {
        const tree: BalanceSheetItem = {
            uid: "p-1",
            kode: "1-1000",
            nama: "Aset Lancar",
            amount: 500000,
            debit: 500000,
            credit: 0,
            children: [
                { uid: "c-1", kode: "1-1100", nama: "Kas", amount: 300000, debit: 300000, credit: 0 },
                { uid: "c-2", kode: "1-1200", nama: "Bank", amount: 200000, debit: 200000, credit: 0 },
            ],
        };
        const sub = getItemSubtotal(tree);
        expect(sub.amount).toBe(500000);
        expect(resolveItemValues(tree, 1).displayAmount).toBe(500000);
    });
});
