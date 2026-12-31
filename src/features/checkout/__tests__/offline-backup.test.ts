import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { useActiveStoreStore } from "@/stores/active-store-store";

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
    },
}));

import { importOfflineBackup } from "../utils/offline-backup";

function makeJsonFile(content: string): File {
    return new File([content], "backup.json", { type: "application/json" });
}

describe("offline-backup importOfflineBackup", () => {
    beforeEach(async () => {
        useActiveStoreStore.getState().setActiveStore("store-backup-test");
        await db.offlineTransactions.clear();
        await db.offlineQueue.clear();
        await db.offlineDebtPayments.clear();
    });

    it("restores valid v2 backup, strips old queue id, and deduplicates existing UIDs", async () => {
        await db.offlineTransactions.put({
            uid: "tx-existing",
            payload: {},
            receiptData: { uid: "tx-existing", subtotal: 0, total: 0, diskon: 0, pajak: 0, metode_pembayaran: "cash", items: [] },
            status: "synced",
            timestamp: "2026-12-30T00:00:00Z",
        });

        const payload = {
            version: 2,
            exportedAt: "2026-12-30T01:00:00Z",
            offlineTransactions: [
                {
                    uid: "tx-existing",
                    payload: {},
                    receiptData: { uid: "tx-existing", subtotal: 0, total: 0, diskon: 0, pajak: 0, metode_pembayaran: "cash", items: [] },
                    status: "pending",
                    timestamp: "2026-12-30T00:00:00Z",
                },
                {
                    uid: "tx-new",
                    payload: { total: 50000 },
                    receiptData: { uid: "tx-new", subtotal: 50000, total: 50000, diskon: 0, pajak: 0, metode_pembayaran: "cash", items: [] },
                    status: "pending",
                    timestamp: "2026-12-30T01:00:00Z",
                },
            ],
            offlineQueue: [
                { id: 99, uid: "tx-new", payload: { total: 50000 }, timestamp: "2026-12-30T01:00:00Z", status: "pending" },
            ],
            offlineDebtPayments: [
                {
                    uid: "debt-new",
                    member_uid: "m-1",
                    member_nama: "Budi",
                    payload: { amount: 10000 },
                    status: "pending",
                    timestamp: "2026-12-30T01:00:00Z",
                    amount: 10000,
                    metode_pembayaran: "cash",
                },
            ],
        };

        const onImported = vi.fn().mockResolvedValue(undefined);
        const ok = await importOfflineBackup(makeJsonFile(JSON.stringify(payload)), onImported);
        expect(ok).toBe(true);
        expect(onImported).toHaveBeenCalledWith(1, 1);

        expect(await db.offlineTransactions.count()).toBe(2);
        expect(await db.offlineQueue.count()).toBe(1);
        const queued = await db.offlineQueue.toArray();
        expect(queued[0].id).not.toBe(99);
        expect(await db.offlineDebtPayments.count()).toBe(1);

        // Re-importing the exact same backup should deduplicate everything
        const secondRun = await importOfflineBackup(makeJsonFile(JSON.stringify(payload)), onImported);
        expect(secondRun).toBe(false);
    });

    it("rejects invalid structure and malformed JSON", async () => {
        const onImported = vi.fn().mockResolvedValue(undefined);
        expect(await importOfflineBackup(makeJsonFile(JSON.stringify({ wrong: true })), onImported)).toBe(false);
        await expect(importOfflineBackup(makeJsonFile("{not-json"), onImported)).rejects.toThrow();
    });
});
