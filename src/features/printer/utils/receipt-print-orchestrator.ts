import { toast } from "sonner";
import printerService from "@/services/printer.service";
import { usePrinterStore } from "@/stores/printer-store";
import { useSettingsStore } from "@/stores/settings-store";
import { buildReceipt58 } from "@/utils/ReceiptFormatter58";
import { buildReceiptMobileApp58 } from "@/utils/ReceiptMobileApp58";
import {
    buildCashDepositMobileApp58,
    buildCashDepositText,
} from "@/utils/ReceiptCashierSession";
import type {
    CashDepositReceiptData,
    NormalizedReceiptData,
} from "../types/receipt.types";

export interface PrintExecutionOptions {
    onMissingPrinter?: () => void;
    loadingMessage?: string;
    successMessage?: string;
}

/**
 * Resolve printer ID/MAC address for this terminal.
 * Never falls back to a hardcoded desktop printer name in Flutter WebView.
 */
export function resolveActivePrinterId(): string | null {
    const localPrinterId = usePrinterStore.getState().printerId?.trim();
    if (localPrinterId) {
        return localPrinterId;
    }

    if (!printerService.isFlutter()) {
        const legacySettingPrinter = useSettingsStore
            .getState()
            .getSetting("printer_id")
            ?.trim();
        if (legacySettingPrinter) {
            return legacySettingPrinter;
        }
    }

    return null;
}

export function formatSaleReceipt(data: NormalizedReceiptData): string {
    return printerService.isFlutter()
        ? buildReceiptMobileApp58(data)
        : buildReceipt58(data);
}

export function formatCashDepositReceipt(data: CashDepositReceiptData): string {
    return printerService.isFlutter()
        ? buildCashDepositMobileApp58(data)
        : buildCashDepositText(data);
}

async function executePrintJob(
    content: string,
    options?: PrintExecutionOptions
): Promise<boolean> {
    const printerId = resolveActivePrinterId();
    if (!printerId) {
        toast.warning("Printer belum dikonfigurasi! Silakan pilih printer terlebih dahulu.");
        options?.onMissingPrinter?.();
        return false;
    }

    const toastId = toast.loading(options?.loadingMessage || "Mencetak struk...");
    try {
        await printerService.print(printerId, content);
        toast.success(options?.successMessage || "Struk berhasil dicetak.", {
            id: toastId,
        });
        return true;
    } catch (err) {
        console.error("Gagal mencetak struk:", err);
        if (printerService.isFlutter()) {
            const msg =
                err instanceof Error && err.message
                    ? err.message
                    : "Pastikan printer Bluetooth menyala dan terhubung.";
            toast.error(`Gagal mencetak struk: ${msg}`, { id: toastId });
        } else {
            toast.error("Gagal mencetak struk. Pastikan local Print Service aktif.", {
                id: toastId,
            });
        }
        return false;
    }
}

export async function printSaleReceipt(
    data: NormalizedReceiptData,
    options?: PrintExecutionOptions
): Promise<boolean> {
    const formatted = formatSaleReceipt(data);
    return executePrintJob(formatted, options);
}

export async function printCashDepositReceipt(
    data: CashDepositReceiptData,
    options?: PrintExecutionOptions
): Promise<boolean> {
    const formatted = formatCashDepositReceipt(data);
    return executePrintJob(formatted, {
        loadingMessage: "Mencetak struk setoran...",
        successMessage: "Struk setoran berhasil dicetak.",
        ...options,
    });
}
