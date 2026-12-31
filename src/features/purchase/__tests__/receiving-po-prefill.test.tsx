import { StrictMode, type ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PurchaseOrder } from "@/features/purchase/types";
import type { Product } from "@/features/master/products/types";
import type { Supplier } from "@/features/master/suppliers/types";
import {
    clearPurchaseItemsStore,
    getPurchaseItemsStore,
} from "@/stores/purchase-items-store";

const mockPoUid = "po-001";
const mockSupplierUid = "sup-001";

const mockSupplier: Supplier = {
    uid: mockSupplierUid,
    nama: "PT Kimia Farma Trading",
    nomor_telepon: "08123456789",
    alamat: "Jl. Jakarta No. 1",
    email: "sales@kf.co.id",
    created_at: "2026-12-01T00:00:00.000Z",
};

const makeProduct = (
    overrides: Pick<Product, "uid" | "barcode" | "nama" | "harga" | "harga_beli" | "stok">
): Product => ({
    ...overrides,
    merek: null,
    status: "active",
    is_jasa: false,
});

const mockPoData: PurchaseOrder = {
    uid: mockPoUid,
    nomor_po: "PO-202612-001",
    supplier_uid: mockSupplierUid,
    supplier_name: mockSupplier.nama,
    supplier: mockSupplier,
    tanggal_po: "2026-12-30T00:00:00.000Z",
    status: "ordered",
    nilai_estimasi: 250000,
    total_diterima: 0,
    receivings_count: 0,
    catatan: null,
    user_uid: "u-001",
    created_at: "2026-12-30T00:00:00.000Z",
    items: [
        {
            uid: "poi-1",
            purchase_order_uid: mockPoUid,
            product_uid: "prod-1",
            kuantitas: 10,
            kuantitas_diterima: 2,
            sisa_belum_diterima: 8,
            harga_estimasi: 10000,
            created_at: "2026-12-30T00:00:00.000Z",
            product: makeProduct({
                uid: "prod-1",
                barcode: "8991001000011",
                nama: "Paracetamol 500mg",
                harga: 12000,
                harga_beli: 10000,
                stok: 50,
            }),
        },
        {
            uid: "poi-2",
            purchase_order_uid: mockPoUid,
            product_uid: "prod-2",
            kuantitas: 5,
            // Intentionally undefined to verify defensive sisa calculation
            kuantitas_diterima: undefined as unknown as number,
            sisa_belum_diterima: 5,
            harga_estimasi: 15000,
            created_at: "2026-12-30T00:00:00.000Z",
            product: makeProduct({
                uid: "prod-2",
                barcode: "8991001000028",
                nama: "Amoxicillin 500mg",
                harga: 18000,
                harga_beli: 15000,
                stok: 20,
            }),
        },
        {
            uid: "poi-3",
            purchase_order_uid: mockPoUid,
            product_uid: "prod-3",
            kuantitas: 4,
            kuantitas_diterima: 4,
            sisa_belum_diterima: 0,
            harga_estimasi: 5000,
            created_at: "2026-12-30T00:00:00.000Z",
            product: makeProduct({
                uid: "prod-3",
                barcode: "8991001000035",
                nama: "Vitamin C (Sudah Lunas Terima)",
                harga: 7000,
                harga_beli: 5000,
                stok: 40,
            }),
        },
    ],
};

const {
    mockSearchParams,
    mockToast,
    mockTutorialState,
    mockUsePurchaseOrderDetail,
    mockUseOutstandingPurchaseOrders,
    mockUseAllSuppliers,
    mockCreateMutation,
} = vi.hoisted(() => ({
    mockSearchParams: { value: `po_uid=po-001` },
    mockToast: {
        success: vi.fn(),
        warning: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
    },
    mockTutorialState: { isRunning: false },
    mockUsePurchaseOrderDetail: vi.fn(),
    mockUseOutstandingPurchaseOrders: vi.fn(),
    mockUseAllSuppliers: vi.fn(),
    mockCreateMutation: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
}));

vi.mock("next/navigation", () => ({
    useSearchParams: () => new URLSearchParams(mockSearchParams.value),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("sonner", () => ({
    toast: mockToast,
}));

vi.mock("@/stores/purchase-tutorial-store", () => ({
    usePurchaseTutorialStore: Object.assign(
        (selector?: (s: typeof mockTutorialState) => unknown) =>
            selector ? selector(mockTutorialState) : mockTutorialState,
        { getState: () => mockTutorialState },
    ),
}));

vi.mock("@/features/master/suppliers/api/suppliers-api", () => ({
    useAllSuppliers: () => mockUseAllSuppliers(),
    useInfiniteSuppliers: () => ({
        data: undefined,
        isLoading: false,
        isFetchingNextPage: false,
        hasNextPage: false,
        fetchNextPage: vi.fn(),
    }),
}));

vi.mock("@/features/purchase/api/purchase-api", () => ({
    usePurchaseOrderDetail: (uid: string | null) => mockUsePurchaseOrderDetail(uid),
    useOutstandingPurchaseOrders: () => mockUseOutstandingPurchaseOrders(),
    useInfinitePurchaseOrders: () => ({
        data: undefined,
        isLoading: false,
        isFetchingNextPage: false,
        hasNextPage: false,
        fetchNextPage: vi.fn(),
    }),
    useScanReceivingProduct: mockCreateMutation,
    useBulkCreateReceiving: mockCreateMutation,
    useBulkReplaceReceivingItems: mockCreateMutation,
    useComparePrices: mockCreateMutation,
    useCompleteReceiving: mockCreateMutation,
    useCreateReceivingHeader: mockCreateMutation,
    useUpdateReceiving: mockCreateMutation,
}));

import { useReceivingFlow } from "@/features/purchase/hooks/use-receiving-flow";

function StrictWrapper({ children }: { children: ReactNode }) {
    return <StrictMode>{children}</StrictMode>;
}

describe("useReceivingFlow PO prefill (?po_uid=...)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clearPurchaseItemsStore("new", "receiving");
        mockSearchParams.value = `po_uid=${mockPoUid}`;
        mockTutorialState.isRunning = false;

        mockUseAllSuppliers.mockReturnValue({ data: [], isLoading: false });
        mockUseOutstandingPurchaseOrders.mockReturnValue({
            data: { data: [] },
            isLoading: false,
        });
        mockUsePurchaseOrderDetail.mockImplementation((uid: string | null) => ({
            data: uid === mockPoUid ? mockPoData : undefined,
            isLoading: false,
        }));
    });

    afterEach(() => {
        clearPurchaseItemsStore("new", "receiving");
    });

    it("prefills purchase_order_uid, supplier_uid, fallback options, and remaining PO items under StrictMode", async () => {
        const { result } = renderHook(
            () =>
                useReceivingFlow({
                    receivingId: "new",
                    onSaveSuccess: vi.fn(),
                }),
            { wrapper: StrictWrapper },
        );

        await waitFor(() => {
            expect(result.current.headerForm.getValues("purchase_order_uid")).toBe(mockPoUid);
            expect(result.current.headerForm.getValues("supplier_uid")).toBe(mockSupplierUid);
            expect(result.current.items).toHaveLength(2);
        });

        expect(
            result.current.poOptions.some(
                (opt) => opt.value === mockPoUid && opt.label.includes("PO-202612-001"),
            ),
        ).toBe(true);
        expect(
            result.current.supplierOptions.some(
                (opt) => opt.value === mockSupplierUid && opt.label === mockSupplier.nama,
            ),
        ).toBe(true);

        const itemsByProduct = new Map(
            result.current.items.map((item) => [item.product_uid, item]),
        );
        expect(itemsByProduct.get("prod-1")?.kuantitas).toBe(8);
        expect(itemsByProduct.get("prod-2")?.kuantitas).toBe(5);
        expect(itemsByProduct.has("prod-3")).toBe(false);
    });

    it("clears stale local store data without wiping ?po_uid= or failing to populate PO items under StrictMode", async () => {
        const store = getPurchaseItemsStore("new", "receiving");
        store.setState({
            headerData: {
                purchase_order_uid: "po-stale-999",
                supplier_uid: "sup-stale-999",
                nomor_faktur: "INV-STALE",
            },
            items: [
                {
                    temp_uid: "stale-temp-1",
                    product_uid: "prod-stale",
                    barcode: "000000000",
                    nama: "Produk Lama",
                    kuantitas: 99,
                    harga_estimasi: 1000,
                },
            ],
            lastUpdated: Date.now(),
        });

        const { result } = renderHook(
            () =>
                useReceivingFlow({
                    receivingId: "new",
                    onSaveSuccess: vi.fn(),
                }),
            { wrapper: StrictWrapper },
        );

        await waitFor(() => {
            expect(result.current.headerForm.getValues("purchase_order_uid")).toBe(mockPoUid);
            expect(result.current.headerForm.getValues("supplier_uid")).toBe(mockSupplierUid);
            expect(result.current.items).toHaveLength(2);
        });

        const productIds = result.current.items.map((item) => item.product_uid);
        expect(productIds).not.toContain("prod-stale");
        expect(productIds).toContain("prod-1");
        expect(productIds).toContain("prod-2");
        expect(result.current.headerForm.getValues("nomor_faktur")).toBe("");
    });

    it("handleConfirmReset clears items, resets header fields to null, and does not re-populate PO", async () => {
        const { result } = renderHook(
            () =>
                useReceivingFlow({
                    receivingId: "new",
                    onSaveSuccess: vi.fn(),
                }),
            { wrapper: StrictWrapper },
        );

        await waitFor(() => {
            expect(result.current.items).toHaveLength(2);
            expect(result.current.headerForm.getValues("purchase_order_uid")).toBe(mockPoUid);
        });

        act(() => {
            result.current.handleConfirmReset();
        });

        await waitFor(() => {
            expect(result.current.items).toHaveLength(0);
            expect(result.current.headerForm.getValues("purchase_order_uid")).toBeNull();
            expect(result.current.headerForm.getValues("supplier_uid")).toBeNull();
        });

        expect(result.current.poId).toBeNull();
        expect(result.current.items).toHaveLength(0);
    });
});
