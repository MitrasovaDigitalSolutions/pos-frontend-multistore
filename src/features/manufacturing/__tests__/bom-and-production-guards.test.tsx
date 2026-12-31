import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bomComponentTypeSchema } from "../bom-component-types/schemas/bom-component-type-schema";
import { copyBomSchema } from "../product-bom/schemas/product-bom-schema";
import { productionCreateSchema } from "@/features/production/schemas/production-schema";
import { calculateProductionSummary } from "@/features/production/utils/production-calculator";
import { CopyBomDialog } from "../product-bom/components/copy-bom-dialog";
import { ProductBomEditor } from "../product-bom/components/product-bom-editor";
import type { Product } from "@/features/master/products/types";

const mockCopyMutate = vi.fn();
const mockSaveMutate = vi.fn();
const EMPTY_BOMS_RESULT = { data: { data: [] }, isLoading: false, refetch: vi.fn() };
const EMPTY_TYPES_RESULT = { data: { data: [] } };
const COPY_MUTATION_RESULT = { mutate: mockCopyMutate, isPending: false };
const SAVE_MUTATION_RESULT = { mutate: mockSaveMutate, isPending: false };
const mockSession = {
    data: { user: { roles: ["operator"], permissions: ["view_production"] } },
    status: "authenticated" as const,
};

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("@/components/shared/barcode-input", () => ({
    BarcodeInput: ({ onProductFound }: { onProductFound: (p: Product) => void }) => (
        <button
            type="button"
            onClick={() =>
                onProductFound({
                    uid: "src-prod-1",
                    nama: "Kaos Sumber M",
                    barcode: "SRC-1",
                    is_raw_material: false,
                    status: "active",
                } as Product)
            }
        >
            Pick Source Product
        </button>
    ),
}));

vi.mock("../product-bom/api/product-bom-api", () => ({
    useCopyProductBom: () => COPY_MUTATION_RESULT,
    useProductBoms: () => EMPTY_BOMS_RESULT,
    useSaveProductBoms: () => SAVE_MUTATION_RESULT,
}));

vi.mock("../bom-component-types/api/bom-component-types-api", () => ({
    useBomComponentTypes: () => EMPTY_TYPES_RESULT,
}));

describe("Wave 7 — Manufacturing BOM & Production Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W7-B12: BOM & Production schemas reject whitespace-only strings, Infinity, and inverted dates", () => {
        expect(bomComponentTypeSchema.safeParse({ kode: "kain", nama: "   " }).success).toBe(false);
        expect(copyBomSchema.safeParse({ source_product_uid: "a", ratio: Number.POSITIVE_INFINITY }).success).toBe(false);

        const inverted = productionCreateSchema.safeParse({
            tanggal_mulai: "2026-12-20",
            tanggal_selesai: "2026-12-10",
            status: "draft",
            materials: [{ product_uid: "m-1", kuantitas: 1 }],
            outputs: [{ product_uid: "o-1", kuantitas: 1, reject_kuantitas: 0 }],
        });
        expect(inverted.success).toBe(false);

        const summary = calculateProductionSummary({
            materials: [{ product_uid: "m-1", kuantitas: Number.POSITIVE_INFINITY, harga_satuan: 1000 }],
            outputs: [{ product_uid: "o-1", kuantitas: -5, reject_kuantitas: 2, update_harga_jual: false }],
            additionalCosts: [{ expense_category_uid: "c-1", tipe_hitung: "per_unit", tarif: Number.NaN }],
            productsMap: {},
        });
        expect(Number.isFinite(summary.totalBiayaBahan)).toBe(true);
        expect(summary.totalQtyGood).toBe(0);
        expect(summary.totalPengeluaranKasBatch).toBe(0);
    });

    it("W7-B8: CopyBomDialog wraps FormProvider so ratio changes submit accurately", async () => {
        render(
            <CopyBomDialog
                open={true}
                onOpenChange={vi.fn()}
                targetProduct={{ uid: "dst-1", nama: "Kaos Target L" } as Product}
            />,
        );

        fireEvent.click(screen.getByRole("button", { name: "Pick Source Product" }));
        const ratioInput = screen.getByPlaceholderText("1.0");
        fireEvent.change(ratioInput, { target: { value: "1,5" } });
        fireEvent.click(screen.getByRole("button", { name: /Terapkan Resep ke Produk Ini/i }));

        await waitFor(() => {
            expect(mockCopyMutate).toHaveBeenCalledTimes(1);
        });
        expect(mockCopyMutate.mock.calls[0][0]).toMatchObject({
            targetProductUid: "dst-1",
            data: { source_product_uid: "src-prod-1", ratio: 1.5 },
        });
    });

    it("W7-B10: ProductBomEditor hides write actions for view_production-only user", () => {
        render(
            <ProductBomEditor
                product={{ uid: "dst-1", nama: "Kaos ReadOnly", barcode: "RO-1" } as Product}
            />,
        );
        expect(screen.queryByRole("button", { name: /Salin dari Produk Lain/i })).toBeNull();
        expect(screen.queryByText("Pick Source Product")).toBeNull();
    });
});
