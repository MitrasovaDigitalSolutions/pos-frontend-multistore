import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TruncatedText } from "../truncated-text";
import { DataTableCellWrapper } from "../data-table-cell-wrapper";

function setElementDimensions(el: HTMLElement, scrollWidth: number, clientWidth: number) {
    Object.defineProperty(el, "scrollWidth", {
        configurable: true,
        value: scrollWidth,
    });
    Object.defineProperty(el, "clientWidth", {
        configurable: true,
        value: clientWidth,
    });
    Object.defineProperty(el, "scrollHeight", {
        configurable: true,
        value: 20,
    });
    Object.defineProperty(el, "clientHeight", {
        configurable: true,
        value: 20,
    });
}

describe("TruncatedText & DataTableCellWrapper", () => {
    it("renders fallback '-' when text is empty or null", () => {
        render(
            <TooltipProvider delayDuration={0}>
                <TruncatedText text={null} />
            </TooltipProvider>
        );
        expect(screen.getByText("-")).toBeInTheDocument();
    });

    it("opens tooltip on hover only when text overflows", async () => {
        render(
            <TooltipProvider delayDuration={0}>
                <TruncatedText text="PT Kimia Farma Trading & Distribution" />
            </TooltipProvider>
        );

        const el = screen.getByText("PT Kimia Farma Trading & Distribution");

        // No overflow -> tooltip stays closed
        setElementDimensions(el, 120, 200);
        fireEvent.mouseEnter(el);
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

        // Overflow -> tooltip opens
        setElementDimensions(el, 320, 150);
        fireEvent.mouseEnter(el);
        await waitFor(() => {
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "PT Kimia Farma Trading & Distribution"
            );
        });
    });

    it("DataTableCellWrapper shows tooltip for overflowing plain span", async () => {
        render(
            <TooltipProvider delayDuration={0}>
                <DataTableCellWrapper>
                    <span>Deskripsi transaksi sangat panjang sekali</span>
                </DataTableCellWrapper>
            </TooltipProvider>
        );

        const span = screen.getByText("Deskripsi transaksi sangat panjang sekali");
        const wrapper = span.parentElement as HTMLElement;
        setElementDimensions(span, 400, 140);

        fireEvent.mouseEnter(wrapper);
        await waitFor(() => {
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Deskripsi transaksi sangat panjang sekali"
            );
        });
    });

    it("DataTableCellWrapper skips duplicate tooltip when child is TruncatedText", async () => {
        render(
            <TooltipProvider delayDuration={0}>
                <DataTableCellWrapper>
                    <TruncatedText text="Sudah pakai TruncatedText" />
                </DataTableCellWrapper>
            </TooltipProvider>
        );

        const el = screen.getByText("Sudah pakai TruncatedText");
        const wrapper = el.parentElement as HTMLElement;
        setElementDimensions(el, 400, 120);

        // Hovering outer wrapper directly should NOT open wrapper's own tooltip
        fireEvent.mouseEnter(wrapper);
        await new Promise((r) => setTimeout(r, 20));
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

        // Hovering TruncatedText itself opens exactly one tooltip
        fireEvent.mouseEnter(el);
        await waitFor(() => {
            expect(screen.getAllByRole("tooltip")).toHaveLength(1);
        });
    });
});
