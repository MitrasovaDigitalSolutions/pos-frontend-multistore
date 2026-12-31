import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductBarcodeDialog, escapeHtml } from "../product-barcode-dialog";
import { ProductImportExport } from "@/features/master/products/components/product-import-export";

const mocks = vi.hoisted(() => ({
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    toastInfo: vi.fn(),
}));

vi.mock("sonner", () => ({
    toast: {
        error: mocks.toastError,
        success: mocks.toastSuccess,
        info: mocks.toastInfo,
    },
}));

vi.mock("@/lib/barcode-utils", async () => {
    const actual = await vi.importActual<typeof import("@/lib/barcode-utils")>(
        "@/lib/barcode-utils"
    );
    return {
        ...actual,
        generateBarcodePreviewDataUrl: ({
            barcode,
            format,
        }: {
            barcode: string;
            format: string;
        }) => {
            const isFallback = format === "EAN13" && !/^\d{12,13}$/.test(barcode);
            return {
                dataUrl: "data:image/png;base64,stub",
                usedFormat: isFallback ? "CODE128" : format,
                isFallback,
            };
        },
    };
});

describe("ProductBarcodeDialog & ProductImportExport safeguards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("escapes HTML special characters for barcode print window (Regression W3-B7)", () => {
        expect(escapeHtml(`<script>"&'</script>`)).toBe(
            "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;"
        );
    });

    it("shows CODE128 fallback notice when switching alphanumeric barcode to EAN13", () => {
        render(
            <ProductBarcodeDialog
                open={true}
                onOpenChange={vi.fn()}
                barcode="POS-GRS-01"
                productName="Air Mineral Dus"
                price={50000}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: "EAN13" }));
        expect(screen.getByText(/Dialihkan ke CODE128/i)).toBeInTheDocument();
    });

    it("uses /api/proxy template download URL (Regression W3-B6) and rejects invalid file type", () => {
        const { container } = render(<ProductImportExport />);

        fireEvent.click(screen.getByRole("button", { name: "Import" }));
        const downloadLink = screen.getByRole("link", { name: /Unduh Template/i });
        expect(downloadLink).toHaveAttribute(
            "href",
            "/api/proxy/v1/template-product/download"
        );

        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        expect(fileInput).toBeTruthy();
        const badFile = new File(["dummy"], "wrong.pdf", { type: "application/pdf" });
        fireEvent.change(fileInput, { target: { files: [badFile] } });

        expect(mocks.toastError).toHaveBeenCalledWith(
            expect.stringContaining("Format file tidak valid")
        );
        expect(container).toBeTruthy();
    });
});
