import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRemittanceSchema, rejectRemittanceSchema } from "../schemas/remittance-schema";
import {
    calculateSelectedItemsSummary,
    getRemittanceDestAccountName,
    getRemittanceDestStoreName,
    getRemittanceItemSaleItem,
    getRemittanceNomor,
    getRemittanceProofUrl,
    getRemittanceSourceAccountName,
    getRemittanceSourceStoreName,
    getRemittanceSubmitUserName,
    getRemittanceVerifyUserName,
    getUnsettledItemMetrics,
} from "../utils/remittance-utils";
import type { StoreRemittance, StoreRemittanceItem, UnsettledTransactionItem } from "../types";

const { mockSession } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-op",
                name: "Operator",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-2",
                stores: [{ uid: "store-2", nama: "Cabang Timur", is_central: false }],
            },
        },
        status: "authenticated" as const,
    },
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-active-store", () => ({
    useActiveStore: () => ({
        activeStore: { uid: "store-2", nama: "Cabang Timur", is_central: false },
        isCentralStore: false,
    }),
}));

vi.mock("../api/remittance-api", () => ({
    useUnsettledRemittanceSummary: () => ({ data: null, isLoading: false }),
    useStoreRemittances: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
    useStoreRemittanceDetail: () => ({ data: null }),
    useVerifyStoreRemittance: () => ({ mutate: vi.fn(), isPending: false }),
    useRejectStoreRemittance: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { RemittanceDashboard } from "../components/remittance-dashboard";
import { RemittanceVerifyDashboard } from "../components/verify/remittance-verify-dashboard";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 5 — Remittance Utils, Schemas & Permission Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("computes item metrics & multi-item summaries accurately (including zero clamp)", () => {
        const i1 = {
            uid: "si-1",
            kuantitas: 2,
            harga_satuan: 50000,
            harga_pasok: 40000,
        } as unknown as UnsettledTransactionItem;
        const m1 = getUnsettledItemMetrics(i1);
        expect(m1.omzet).toBe(100000);
        expect(m1.wajibSetor).toBe(80000);
        expect(m1.komisi).toBe(20000);

        const i2 = {
            uid: "si-2",
            kuantitas: 1,
            subtotal: 30000,
            wajib_setor: 40000,
        } as unknown as UnsettledTransactionItem;
        const m2 = getUnsettledItemMetrics(i2);
        expect(m2.komisi).toBe(0);

        const summary = calculateSelectedItemsSummary([i1, i2]);
        expect(summary.totalOmzet).toBe(130000);
        expect(summary.totalWajibSetor).toBe(120000);
        expect(summary.totalFeeKomisi).toBe(10000);
        expect(summary.itemsCount).toBe(2);
        expect(summary.totalKuantitas).toBe(3);
    });

    it("resolves fallback accessors cleanly when fields are absent", () => {
        expect(getRemittanceNomor(null)).toBe("—");
        expect(getRemittanceProofUrl(null)).toBeNull();
        expect(getRemittanceSourceStoreName(null)).toBe("Cabang");
        expect(getRemittanceDestStoreName(null)).toBe("Toko Pusat");
        expect(getRemittanceSourceAccountName(null)).toBe("Kas Toko");
        expect(getRemittanceDestAccountName(null)).toBe("Kas Pusat");
        expect(getRemittanceSubmitUserName(null)).toBe("—");
        expect(getRemittanceVerifyUserName(null)).toBe("—");

        const rem = {
            nomor_setoran: "RMT-FB-1",
            store_source_nama: "Cabang Selatan",
            store_destination_nama: "HQ Utama",
            cash_account_source_nama: "Kas Cabang",
            cash_account_dest_nama: "Bank BCA HQ",
            user_submit_nama: "Budi",
            user_verify_nama: "Siti",
        } as unknown as StoreRemittance;
        expect(getRemittanceNomor(rem)).toBe("RMT-FB-1");
        expect(getRemittanceSourceStoreName(rem)).toBe("Cabang Selatan");
        expect(getRemittanceDestStoreName(rem)).toBe("HQ Utama");
        expect(getRemittanceSourceAccountName(rem)).toBe("Kas Cabang");
        expect(getRemittanceDestAccountName(rem)).toBe("Bank BCA HQ");
        expect(getRemittanceSubmitUserName(rem)).toBe("Budi");
        expect(getRemittanceVerifyUserName(rem)).toBe("Siti");

        const item = { saleItem: { uid: "si-9" } } as unknown as StoreRemittanceItem;
        expect(getRemittanceItemSaleItem(item)?.uid).toBe("si-9");
    });

    it("W5-B9: validates createRemittanceSchema and trims rejectRemittanceSchema", () => {
        expect(
            createRemittanceSchema.safeParse({
                sale_item_uids: [],
                cash_account_source_uid: "cash-1",
                nominal_disetor: 10000,
            }).success,
        ).toBe(false);

        expect(rejectRemittanceSchema.safeParse({ alasan: "   " }).success).toBe(false);
        expect(rejectRemittanceSchema.safeParse({ alasan: " ab " }).success).toBe(false);
        expect(rejectRemittanceSchema.parse({ alasan: "  Dana belum masuk  " }).alasan).toBe(
            "Dana belum masuk",
        );
    });

    it("W5-B8: blocks unauthorized users on RemittanceDashboard and RemittanceVerifyDashboard", () => {
        const w = createWrapper();
        const { unmount } = render(<RemittanceDashboard />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
        unmount();

        render(<RemittanceVerifyDashboard />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
    });
});
