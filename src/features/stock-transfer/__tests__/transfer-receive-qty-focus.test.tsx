import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StockTransferItem } from "@/features/stock-transfer/types";
import type { ReceiveFormValues } from "@/features/stock-transfer/components/detail/types";

vi.mock("@/hooks/use-device", () => ({
    useDeviceResponsive: () => ({
        isMobile: false,
        isTablet: false,
        isDesktop: true,
    }),
}));

vi.mock("@/stores/transfer-tutorial-store", () => ({
    useTransferTutorialStore: (selector: (s: { isRunning: boolean }) => unknown) =>
        selector({ isRunning: false }),
}));

import { TransferDetailItemsTable } from "@/features/stock-transfer/components/detail/transfer-detail-items-table";

const mockItems: StockTransferItem[] = [
    {
        uid: "item-1",
        stock_transfer_uid: "trf-1",
        product_uid: "prod-1",
        kuantitas: 200,
        kuantitas_diterima: null,
        stok_sebelum_source: null,
        stok_sesudah_source: null,
        stok_sebelum_dest: null,
        stok_sesudah_dest: null,
        harga_beli_avg: 0,
        status: null,
        keterangan: null,
        product: {
            uid: "prod-1",
            nama: "Paracetamol 500mg Tablet",
            barcode: "8991001000011",
            harga_jual: 1000,
            stok: 500,
            satuan: "Pcs",
        },
    },
    {
        uid: "item-2",
        stock_transfer_uid: "trf-1",
        product_uid: "prod-2",
        kuantitas: 10,
        kuantitas_diterima: null,
        stok_sebelum_source: null,
        stok_sesudah_source: null,
        stok_sebelum_dest: null,
        stok_sesudah_dest: null,
        harga_beli_avg: 0,
        status: null,
        keterangan: null,
        product: {
            uid: "prod-2",
            nama: "Amoxicillin 500mg Kaplet",
            barcode: "8991001000028",
            harga_jual: 2000,
            stok: 100,
            satuan: "Pcs",
        },
    },
];

function TestHarness({
    onMethods,
}: {
    onMethods: (methods: UseFormReturn<ReceiveFormValues>) => void;
}) {
    const methods = useForm<ReceiveFormValues>({
        defaultValues: {
            items: mockItems.map((item) => ({
                product_uid: item.product_uid,
                status: null,
                jenis_selisih: null,
                kuantitas_diterima: item.kuantitas,
                kuantitas_return: 0,
                kuantitas_koreksi: null,
                jenis_validasi: null,
                keterangan: "",
            })),
        },
    });
    onMethods(methods);

    return (
        <FormProvider {...methods}>
            <TransferDetailItemsTable
                items={mockItems}
                canReceive={true}
                onReceiveItemSubmit={vi.fn().mockResolvedValue(true)}
            />
        </FormProvider>
    );
}

describe("TransferDetailItemsTable Qty Diterima focus persistence", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("keeps focus on the same input element across sequential edits", async () => {
        const holder: { methods: UseFormReturn<ReceiveFormValues> | null } = { methods: null };
        render(
            <TestHarness
                onMethods={(m) => {
                    holder.methods = m;
                }}
            />,
        );

        const input = document.getElementById("transfer-receive-qty-0") as HTMLInputElement;
        expect(input).toBeInstanceOf(HTMLInputElement);
        input.focus();
        expect(document.activeElement).toBe(input);

        const sequence = ["20", "2", "", "1", "15", "150"];
        for (const nextVal of sequence) {
            fireEvent.change(input, { target: { value: nextVal, selectionStart: nextVal.length } });
            expect(document.activeElement).toBe(input);
        }

        await waitFor(() => {
            expect(holder.methods?.getValues("items.0.kuantitas_diterima")).toBe(150);
        });
        expect(document.activeElement).toBe(input);
    });

    it("keeps focus after opening and closing ReceivingConfirmDialog", async () => {
        const holder: { methods: UseFormReturn<ReceiveFormValues> | null } = { methods: null };
        render(
            <TestHarness
                onMethods={(m) => {
                    holder.methods = m;
                }}
            />,
        );

        const terimaBtn = document.getElementById("transfer-btn-terima-0") as HTMLButtonElement;
        expect(terimaBtn).toBeInstanceOf(HTMLButtonElement);
        fireEvent.click(terimaBtn);

        await waitFor(() => {
            expect(screen.getByText("Konfirmasi Penerimaan Item")).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole("button", { name: /Batal/i }));

        await waitFor(() => {
            expect(screen.queryByText("Konfirmasi Penerimaan Item")).not.toBeInTheDocument();
        });

        const input = document.getElementById("transfer-receive-qty-0") as HTMLInputElement;
        input.focus();
        expect(document.activeElement).toBe(input);

        for (const nextVal of ["1", "18", "185"]) {
            fireEvent.change(input, { target: { value: nextVal, selectionStart: nextVal.length } });
            expect(document.activeElement).toBe(input);
        }

        expect(holder.methods?.getValues("items.0.kuantitas_diterima")).toBe(185);
    });

    it("handles replacing 200 with 111 and editing row 2 without losing focus or cursor position", async () => {
        const holder: { methods: UseFormReturn<ReceiveFormValues> | null } = { methods: null };
        render(
            <TestHarness
                onMethods={(m) => {
                    holder.methods = m;
                }}
            />,
        );

        const row1Input = document.getElementById("transfer-receive-qty-0") as HTMLInputElement;
        expect(row1Input).toBeInstanceOf(HTMLInputElement);
        expect(row1Input.value).toBe("200");

        row1Input.focus();
        expect(document.activeElement).toBe(row1Input);

        for (const nextVal of ["1", "11", "111"]) {
            fireEvent.change(row1Input, {
                target: { value: nextVal, selectionStart: nextVal.length },
            });
            expect(document.activeElement).toBe(row1Input);
            expect(row1Input.value).toBe(nextVal);
            expect(row1Input.selectionStart).toBe(nextVal.length);
        }

        expect(holder.methods?.getValues("items.0.kuantitas_diterima")).toBe(111);

        const row2Input = document.getElementById("items.1.kuantitas_diterima") as HTMLInputElement;
        expect(row2Input).toBeInstanceOf(HTMLInputElement);
        expect(row2Input.value).toBe("10");

        row2Input.focus();
        expect(document.activeElement).toBe(row2Input);

        for (const nextVal of ["5", "55"]) {
            fireEvent.change(row2Input, {
                target: { value: nextVal, selectionStart: nextVal.length },
            });
            expect(document.activeElement).toBe(row2Input);
            expect(row2Input.value).toBe(nextVal);
            expect(row2Input.selectionStart).toBe(nextVal.length);
        }

        expect(holder.methods?.getValues("items.1.kuantitas_diterima")).toBe(55);
        expect(holder.methods?.getValues("items.0.kuantitas_diterima")).toBe(111);
    });
});
