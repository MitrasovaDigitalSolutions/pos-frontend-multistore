import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/features/master/products/types";
import { queryKeys } from "@/lib/query-keys";
import type { SupplierSale, SupplierSaleItem } from "../types";
import { SupplierSaleItemsDialog } from "../components/supplier-sales-items-dialog";

const mocks = vi.hoisted(() => ({
    apiGetData: vi.fn(),
    apiPost: vi.fn(),
    apiPut: vi.fn(),
    apiDelete: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    toastInfo: vi.fn(),
}));

vi.mock("@/shared/api/api-client", () => ({
    apiGetData: mocks.apiGetData,
    apiGetList: vi.fn(),
    apiPost: mocks.apiPost,
    apiPut: mocks.apiPut,
    apiDelete: mocks.apiDelete,
}));

vi.mock("sonner", () => ({
    toast: {
        success: mocks.toastSuccess,
        error: mocks.toastError,
        info: mocks.toastInfo,
    },
}));

const sampleNewProduct: Product = {
    uid: "prod-new",
    nama: "Kopi Susu Kaleng",
    merek: null,
    barcode: "899000111222",
    harga: 12000,
    harga_beli: 8500,
    stok: 15,
    status: "active",
    satuan: "pcs",
};

vi.mock("@/components/shared/barcode-input", () => ({
    BarcodeInput: ({ onProductFound }: { onProductFound: (product: Product) => void }) => (
        <button type="button" onClick={() => onProductFound(sampleNewProduct)}>
            Mock Add Product
        </button>
    ),
}));

const baseItem: SupplierSaleItem = {
    uid: "item-1",
    supplier_sales_uid: "sale-1",
    product_uid: "prod-1",
    harga_estimasi: 10000,
    product: {
        uid: "prod-1",
        nama: "Air Mineral Botol",
        barcode: "899000000001",
    },
};

const baseSale: SupplierSale = {
    uid: "sale-1",
    supplier_uid: "sup-1",
    nama: "Sales Mei",
    status: "active",
    items: [baseItem],
};

function renderDialog() {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    queryClient.setQueryData(queryKeys.supplierSales.detail(baseSale.uid), baseSale);

    return render(
        <QueryClientProvider client={queryClient}>
            <SupplierSaleItemsDialog sale={baseSale} open={true} onOpenChange={vi.fn()} />
        </QueryClientProvider>
    );
}

describe("SupplierSaleItemsDialog optimistic updates", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.apiGetData.mockResolvedValue(baseSale);
    });

    it("adds product optimistically without blocking overlay and rolls back on error", async () => {
        let rejectPost!: (err: Error) => void;
        mocks.apiPost.mockReturnValueOnce(
            new Promise((_resolve, reject) => {
                rejectPost = reject;
            })
        );

        renderDialog();

        // Click mock scanner to add product
        fireEvent.click(screen.getByRole("button", { name: "Mock Add Product" }));

        // Appears immediately while POST is still pending, with no blocking overlay
        await waitFor(() => {
            expect(screen.getAllByText("Kopi Susu Kaleng").length).toBeGreaterThan(0);
        });
        expect(screen.queryByText("Memperbarui...")).not.toBeInTheDocument();

        // Reject POST -> optimistic row rolls back and error toast fires
        await act(async () => {
            rejectPost(new Error("Network error"));
        });

        await waitFor(() => {
            expect(screen.queryAllByText("Kopi Susu Kaleng")).toHaveLength(0);
        });
        expect(mocks.toastError).toHaveBeenCalledWith("Network error");
    });

    it("debounces price edits into a single PUT request without blocking overlay", async () => {
        vi.useFakeTimers();
        mocks.apiPut.mockResolvedValue({
            data: { ...baseItem, harga_estimasi: 25000 },
        });

        try {
            renderDialog();

            const priceInputs = screen.getAllByRole("textbox");
            const desktopInput = priceInputs[priceInputs.length - 1];

            fireEvent.change(desktopInput, { target: { value: "25" } });
            fireEvent.change(desktopInput, { target: { value: "2500" } });
            fireEvent.change(desktopInput, { target: { value: "25000" } });

            // Before 500ms debounce, no PUT fired
            expect(mocks.apiPut).not.toHaveBeenCalled();

            await act(async () => {
                vi.advanceTimersByTime(550);
            });

            expect(mocks.apiPut).toHaveBeenCalledTimes(1);
            expect(mocks.apiPut).toHaveBeenCalledWith(
                expect.stringContaining("prod-1"),
                { product_uid: "prod-1", harga_estimasi: 25000 }
            );
            expect(screen.queryByText("Memperbarui...")).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    it("removes product optimistically on confirm and restores it on DELETE failure", async () => {
        let rejectDelete!: (err: Error) => void;
        mocks.apiDelete.mockReturnValueOnce(
            new Promise((_resolve, reject) => {
                rejectDelete = reject;
            })
        );

        renderDialog();

        // Click delete icon button for Air Mineral Botol
        const deleteButtons = screen.getAllByRole("button", { name: "Hapus Air Mineral Botol" });
        fireEvent.click(deleteButtons[0]);

        // Confirm deletion in ConfirmDialog
        fireEvent.click(screen.getByRole("button", { name: "Ya, Hapus" }));

        // Removed immediately while DELETE is still pending
        await waitFor(() => {
            expect(screen.queryAllByText("Air Mineral Botol")).toHaveLength(0);
        });
        expect(screen.queryByText("Memperbarui...")).not.toBeInTheDocument();

        // Reject DELETE -> restored with error toast
        await act(async () => {
            rejectDelete(new Error("Delete failed"));
        });

        await waitFor(() => {
            expect(screen.getAllByText("Air Mineral Botol").length).toBeGreaterThan(0);
        });
        expect(mocks.toastError).toHaveBeenCalledWith("Delete failed");
    });
});
