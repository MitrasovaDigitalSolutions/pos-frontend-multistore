import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/features/master/products/types";
import { BarcodeInput } from "../barcode-input";

const mocks = vi.hoisted(() => ({
    lookupExactBarcodeLocal: vi.fn(),
    lookupBarcodeLocal: vi.fn(),
    searchSuggestionsLocal: vi.fn().mockResolvedValue([]),
    lookupProductByBarcode: vi.fn(),
    dbBulkPut: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/features/checkout/services/product-local-repository", () => ({
    productLocalRepository: {
        lookupExactBarcodeLocal: mocks.lookupExactBarcodeLocal,
        lookupBarcodeLocal: mocks.lookupBarcodeLocal,
        searchSuggestionsLocal: mocks.searchSuggestionsLocal,
    },
}));

vi.mock("@/features/purchase/api/purchase-api", () => ({
    lookupProductByBarcode: mocks.lookupProductByBarcode,
}));

vi.mock("@/lib/db", () => ({
    db: {
        products: {
            bulkPut: mocks.dbBulkPut,
        },
    },
}));

const sampleProduct: Product = {
    uid: "prod-1",
    nama: "Air Mineral Dus 600ml",
    merek: null,
    barcode: "8991234567890",
    harga: 50000,
    stok: 20,
    status: "active",
    is_raw_material: false,
    is_jasa: false,
    batches: [
        {
            uid: "batch-1",
            batch_number: "BATCH-2026-A",
            current_stock: 20,
            expired_date: "2027-12-31",
        },
    ],
};

function renderBarcodeInput(props: React.ComponentProps<typeof BarcodeInput>) {
    const queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
        },
    });
    return render(
        <QueryClientProvider client={queryClient}>
            <BarcodeInput autoFocusOnMount={false} {...props} />
        </QueryClientProvider>
    );
}

describe("BarcodeInput exact barcode/batch auto-add on Enter", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.searchSuggestionsLocal.mockResolvedValue([]);
        mocks.lookupExactBarcodeLocal.mockResolvedValue(null);
        mocks.lookupBarcodeLocal.mockResolvedValue(null);
        mocks.lookupProductByBarcode.mockResolvedValue([]);
    });

    it("auto-adds product and clears input on exact barcode + Enter without opening search dialog", async () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        renderBarcodeInput({
            products: [sampleProduct],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
            isRawMaterial: false,
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "8991234567890" } });
        fireEvent.keyDown(input, { key: "Enter" });

        await waitFor(() => {
            expect(onProductFound).toHaveBeenCalledTimes(1);
        });
        expect(onProductFound).toHaveBeenCalledWith(sampleProduct);
        expect(onSearchSubmit).not.toHaveBeenCalled();
        expect(input).toHaveValue("");
    });

    it("auto-adds product on exact batch number + Enter without opening search dialog", async () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        renderBarcodeInput({
            products: [sampleProduct],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
            isRawMaterial: false,
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "batch-2026-a" } });
        fireEvent.keyDown(input, { key: "Enter" });

        await waitFor(() => {
            expect(onProductFound).toHaveBeenCalledTimes(1);
        });
        expect(onProductFound).toHaveBeenCalledWith(sampleProduct);
        expect(onSearchSubmit).not.toHaveBeenCalled();
    });

    it("falls back to onSearchSubmit on partial product name + Enter", async () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        renderBarcodeInput({
            products: [sampleProduct],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
            isRawMaterial: false,
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "Air Mineral" } });
        fireEvent.keyDown(input, { key: "Enter" });

        await waitFor(() => {
            expect(onSearchSubmit).toHaveBeenCalledWith("Air Mineral");
        });
        expect(onProductFound).not.toHaveBeenCalled();
    });

    it("ignores Enter when input is empty or whitespace", async () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        renderBarcodeInput({
            products: [sampleProduct],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "   " } });
        fireEvent.keyDown(input, { key: "Enter" });

        await new Promise((r) => setTimeout(r, 30));
        expect(onProductFound).not.toHaveBeenCalled();
        expect(onSearchSubmit).not.toHaveBeenCalled();
    });

    it("calls onSearchSubmit directly when clicking 'Cari Selengkapnya' button", () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        renderBarcodeInput({
            products: [sampleProduct],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "8991234567890" } });
        fireEvent.click(screen.getByRole("button", { name: "Cari Selengkapnya" }));

        expect(onSearchSubmit).toHaveBeenCalledWith("8991234567890");
        expect(onProductFound).not.toHaveBeenCalled();
    });

    it("supports IndexedDB/API exact fallback when products prop is empty", async () => {
        const onProductFound = vi.fn();
        const onSearchSubmit = vi.fn();

        // Case A: Exact barcode found in API when local lookup misses
        mocks.lookupExactBarcodeLocal.mockResolvedValueOnce(null);
        mocks.lookupProductByBarcode.mockResolvedValueOnce([sampleProduct]);

        renderBarcodeInput({
            products: [],
            onProductFound,
            onSearchSubmit,
            searchLabel: "Cari Selengkapnya",
            mode: "sell",
            isRawMaterial: false,
        });

        const input = screen.getByRole("textbox");
        fireEvent.change(input, { target: { value: "8991234567890" } });
        fireEvent.keyDown(input, { key: "Enter" });

        await waitFor(() => {
            expect(onProductFound).toHaveBeenCalledWith(sampleProduct);
        });
        expect(onSearchSubmit).not.toHaveBeenCalled();

        // Case B: API returns only non-exact name match -> falls back to onSearchSubmit
        mocks.lookupExactBarcodeLocal.mockResolvedValueOnce(null);
        mocks.lookupProductByBarcode.mockResolvedValueOnce([sampleProduct]);

        fireEvent.change(input, { target: { value: "Air" } });
        fireEvent.keyDown(input, { key: "Enter" });

        await waitFor(() => {
            expect(onSearchSubmit).toHaveBeenCalledWith("Air");
        });
        expect(onProductFound).toHaveBeenCalledTimes(1);
    });
});
