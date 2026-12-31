import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdjustPointsDialog } from "../components/adjust-points-dialog";
import type { Member } from "../types";

const mocks = vi.hoisted(() => ({
    mutate: vi.fn(),
    isPending: false,
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
}));

vi.mock("../api/members-api", () => ({
    useUpdateMemberPoints: () => ({
        mutate: mocks.mutate,
        isPending: mocks.isPending,
    }),
}));

vi.mock("sonner", () => ({
    toast: {
        error: mocks.toastError,
        success: mocks.toastSuccess,
    },
}));

const sampleMember: Member = {
    uid: "mem-1",
    kode: "MBR-001",
    nama: "Budi Santoso",
    email: null,
    nomor_telepon: null,
    alamat: null,
    tanggal_lahir: null,
    jenis_kelamin: null,
    poin: 120,
    hutang: 0,
    status: "active",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
};

describe("AdjustPointsDialog validation & double-submit guard (Regression W3-B1)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.isPending = false;
    });

    it("submits numeric points coerced from input string with note", async () => {
        render(
            <AdjustPointsDialog open={true} onOpenChange={vi.fn()} member={sampleMember} />
        );

        fireEvent.change(screen.getByLabelText("Jumlah Poin"), { target: { value: "50" } });
        fireEvent.change(screen.getByLabelText("Catatan / Keterangan"), {
            target: { value: "Bonus promo" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Simpan Penyesuaian/i }));

        await waitFor(() => {
            expect(mocks.mutate).toHaveBeenCalledTimes(1);
        });
        expect(mocks.mutate).toHaveBeenCalledWith(
            {
                uid: "mem-1",
                data: { type: "add", points: 50, note: "Bonus promo" },
            },
            expect.any(Object)
        );
    });

    it("blocks subtracting more points than member balance", async () => {
        render(
            <AdjustPointsDialog open={true} onOpenChange={vi.fn()} member={sampleMember} />
        );

        const typeSelect = screen.getByRole("button", { name: "Tambah Poin" });
        fireEvent.click(typeSelect);
        fireEvent.click(await screen.findByText("Kurangi Poin"));

        fireEvent.change(screen.getByLabelText("Jumlah Poin"), { target: { value: "200" } });
        fireEvent.change(screen.getByLabelText("Catatan / Keterangan"), {
            target: { value: "Refund berlebih" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Simpan Penyesuaian/i }));

        await waitFor(() => {
            expect(mocks.toastError).toHaveBeenCalledWith(
                "Pengurangan poin melebihi saldo poin saat ini"
            );
        });
        expect(mocks.mutate).not.toHaveBeenCalled();
    });

    it("disables submit button while mutation is pending", () => {
        mocks.isPending = true;
        render(
            <AdjustPointsDialog open={true} onOpenChange={vi.fn()} member={sampleMember} />
        );

        expect(document.getElementById("btn-submit-adjust-points")).toBeDisabled();
    });
});
