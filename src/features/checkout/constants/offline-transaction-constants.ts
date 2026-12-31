import {
    IconAlertTriangle,
    IconCash,
    IconCheck,
    IconClock,
    IconCreditCard,
    IconNotebook,
} from "@tabler/icons-react";
import { formatDate, formatToTime } from "@/lib/date-utils";
import type { OfflineRecord } from "@/features/checkout/components/offline-transactions-dialog";

export type OfflineStatusKey = "pending" | "synced" | "failed";

export interface OfflineStatusMeta {
    label: string;
    icon: typeof IconClock;
    badgeClass: string;
    iconClass: string;
}

export const OFFLINE_STATUS_CONFIG: Record<OfflineStatusKey, OfflineStatusMeta> = {
    pending: {
        label: "Belum Dikirim",
        icon: IconClock,
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        iconClass: "text-amber-500",
    },
    synced: {
        label: "Sudah Dikirim",
        icon: IconCheck,
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        iconClass: "text-emerald-500",
    },
    failed: {
        label: "Gagal Kirim",
        icon: IconAlertTriangle,
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        iconClass: "text-rose-500",
    },
};

export interface OfflinePaymentMeta {
    label: string;
    icon: typeof IconCash;
}

export const OFFLINE_PAYMENT_LABELS: Record<string, OfflinePaymentMeta> = {
    cash: { label: "Tunai", icon: IconCash },
    card: { label: "EDC/Kartu", icon: IconCreditCard },
    debt: { label: "Hutang", icon: IconNotebook },
};

export function formatOfflineDateTime(iso: string): { date: string; time: string } {
    const formattedDate = formatDate(iso, "dd MMM yyyy");
    const formattedTime = formatToTime(iso, true);
    return {
        date: formattedDate || "-",
        time: formattedTime || "-",
    };
}

export interface OfflineRecordDisplayMeta {
    isDebtPayment: boolean;
    isSyncable: boolean;
    statusConfig: OfflineStatusMeta;
    payment: OfflinePaymentMeta;
    displayTotal: number;
    detailContent: string;
    date: string;
    time: string;
}

export function getOfflineRecordDisplay(record: OfflineRecord): OfflineRecordDisplayMeta {
    const isDebtPayment = record.recordType === "debt_payment";
    const isSyncable = record.status === "pending" || record.status === "failed";
    const statusConfig = OFFLINE_STATUS_CONFIG[record.status] ?? OFFLINE_STATUS_CONFIG.pending;

    const payMode = isDebtPayment
        ? record.metode_pembayaran
        : String(record.payload.metode_pembayaran || "cash");
    const payment = OFFLINE_PAYMENT_LABELS[payMode] ?? OFFLINE_PAYMENT_LABELS.cash;

    const displayTotal = isDebtPayment ? record.amount : record.receiptData?.total ?? 0;
    const detailContent = isDebtPayment
        ? record.member_nama
        : `${record.receiptData?.items?.length ?? 0} item`;

    const { date, time } = formatOfflineDateTime(record.timestamp);

    return {
        isDebtPayment,
        isSyncable,
        statusConfig,
        payment,
        displayTotal,
        detailContent,
        date,
        time,
    };
}
