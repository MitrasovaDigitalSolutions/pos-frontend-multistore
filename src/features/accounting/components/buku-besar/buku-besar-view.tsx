"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { IconBook } from "@tabler/icons-react";
import { hasPermission, hasRole } from "@/constants/roles";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { FormDatePicker } from "@/components/forms/form-date-picker";
import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { todayStr } from "@/lib/date-utils";
import { useGeneralLedger } from "@/features/accounting/api/reports-api";
import { FormCoaPicker } from "../shared";
import type { GeneralLedgerEntry } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { JournalTutorialController } from "@/features/accounting/journal-tutorial/components/journal-tutorial-controller";

interface BukuBesarFilterValues {
    from: string;
    to: string;
    coaUid: string;
}

// Helper to safely format ledger transaction date without timezone skew
function formatLedgerDate(rawDate?: string | null): string {
    if (!rawDate) return "-";
    const match = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return rawDate;
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const d = new Date(year, month, day);
    if (isNaN(d.getTime())) return rawDate;
    return format(d, "dd MMM yyyy", { locale: localeId });
}

// Helper to extract time (HH:mm) solely from transaction_date
function formatLedgerTime(transactionDate?: string | null): string | null {
    if (!transactionDate) return null;
    const match = transactionDate.match(/(?:T|\s)(\d{2}):(\d{2})/);
    if (match) {
        return `${match[1]}:${match[2]}`;
    }
    return null;
}

export function BukuBesarView() {
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const hasViewReports =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_reports");

    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(50);

    // Server Sorting States (Default: transaction_date DESC)
    const [sortBy, setSortBy] = useState<string>("transaction_date");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

    // Form Context for Reusable Components
    const methods = useForm<BukuBesarFilterValues>({
        defaultValues: {
            from: "",
            to: todayStr(),
            coaUid: "",
        },
    });

    const [from, to, coaUid] = useWatch({
        control: methods.control,
        name: ["from", "to", "coaUid"],
    });

    const filterKey = `${from || ""}|${to || ""}|${coaUid || ""}`;
    const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
    if (filterKey !== prevFilterKey) {
        setPrevFilterKey(filterKey);
        if (page !== 1) setPage(1);
    }

    const { data, isLoading, isFetching } = useGeneralLedger(
        {
            from: from || undefined,
            to: to || undefined,
            chart_of_account_uid: coaUid || undefined,
            page,
            per_page: perPage,
            sort_by: sortBy,
            sort_order: sortOrder,
        },
        { enabled: hasViewReports }
    );

    const columns = useMemo<ColumnDef<GeneralLedgerEntry>[]>(
        () => [
            {
                accessorKey: "transaction_date",
                header: "Tanggal & Jam",
                cell: ({ row }) => {
                    const rawDate = row.original.transaction_date;
                    const dateFormatted = formatLedgerDate(rawDate);
                    const timeFormatted = formatLedgerTime(rawDate);

                    return (
                        <div className="space-y-0.5 whitespace-nowrap">
                            <span className="text-slate-800 dark:text-slate-200 font-bold text-xs block truncate">
                                {dateFormatted}
                            </span>
                            {timeFormatted ? (
                                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 block truncate">
                                    {timeFormatted}
                                </span>
                            ) : null}
                        </div>
                    );
                },
                size: 130,
            },
            {
                accessorKey: "kode",
                header: "Akun",
                cell: ({ row }) => {
                    const kode = row.original.kode ?? "-";
                    const nama = row.original.nama || "-";
                    const saldoNormal = row.original.saldo_normal;

                    return (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div className="flex items-center gap-1.5 overflow-hidden cursor-default group py-0.5">
                                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs shrink-0 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                        {kode}
                                    </span>
                                    <span className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                                        {nama}
                                    </span>
                                </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="start" className="max-w-xs space-y-1 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur border border-slate-700/50 shadow-xl p-2.5 text-slate-100">
                                <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-xs text-emerald-400">
                                        [{kode}]
                                    </span>
                                    {saldoNormal ? (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 dark:bg-slate-700 text-slate-300 capitalize border border-slate-600/40">
                                            Normal: {saldoNormal}
                                        </span>
                                    ) : null}
                                </div>
                                <p className="text-xs font-medium text-slate-200 leading-snug">
                                    {nama}
                                </p>
                            </TooltipContent>
                        </Tooltip>
                    );
                },
                size: 220,
            },
            {
                accessorKey: "description",
                header: "Keterangan",
                cell: ({ row }) => {
                    const desc = row.original.description || row.original.reference_type || "-";
                    const refType = row.original.reference_type;
                    const refUid = row.original.reference_uid;

                    return (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <span className="text-slate-700 dark:text-slate-300 text-xs block truncate cursor-default hover:text-slate-900 dark:hover:text-slate-100 transition-colors py-0.5">
                                    {desc}
                                </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="start" className="max-w-sm space-y-1 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur border border-slate-700/50 shadow-xl p-2.5 text-slate-100">
                                <p className="text-xs leading-relaxed break-words font-medium">
                                    {desc}
                                </p>
                                {refType ? (
                                    <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-1 border-t border-slate-700/50">
                                        <span>Tipe Ref: <span className="font-mono text-slate-300">{refType}</span></span>
                                        {refUid ? (
                                            <span className="truncate max-w-[140px] font-mono text-slate-500">
                                                #{refUid.slice(0, 8)}
                                            </span>
                                        ) : null}
                                    </div>
                                ) : null}
                            </TooltipContent>
                        </Tooltip>
                    );
                },
                size: 300,
            },
            {
                accessorKey: "debit",
                header: "Debit",
                cell: ({ row }) => (
                    <span className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold tabular-nums text-right block truncate">
                        {Number(row.original.debit) > 0
                            ? formatRupiah(Number(row.original.debit))
                            : "-"}
                    </span>
                ),
                size: 140,
            },
            {
                accessorKey: "credit",
                header: "Kredit",
                cell: ({ row }) => (
                    <span className="text-rose-600 dark:text-rose-455 text-xs font-semibold tabular-nums text-right block truncate">
                        {Number(row.original.credit) > 0
                            ? formatRupiah(Number(row.original.credit))
                            : "-"}
                    </span>
                ),
                size: 140,
            },
            {
                accessorKey: "source",
                header: "Sumber",
                cell: ({ row }) =>
                    row.original.source === "manual" ? (
                        <Badge className="bg-amber-50 text-amber-700 border-amber-250 text-[10px] font-semibold px-2 py-0.5 border dark:bg-amber-955/20 dark:text-amber-400 dark:border-amber-900/30">
                            Manual
                        </Badge>
                    ) : (
                        <Badge className="bg-blue-50 text-blue-700 border-blue-250 text-[10px] font-semibold px-2 py-0.5 border dark:bg-blue-955/20 dark:text-blue-400 dark:border-blue-900/30">
                            GL
                        </Badge>
                    ),
                size: 90,
            },
        ],
        []
    );

    const entries = data?.data ?? [];
    const meta = data?.meta;

    if (!hasViewReports) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat laporan buku besar."
                requiredPermission="view_reports"
            />
        );
    }

    return (
        <div className="space-y-6 pb-28 sm:pb-8">
            {/* Header Hero Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
                <div className="flex items-center gap-4">
                    {/* Glowing Icon Container */}
                    <div className="relative flex items-center justify-center p-3.5 bg-gradient-to-br from-emerald-500 to-teal-600 dark:from-emerald-600 dark:to-teal-800 text-white rounded-2xl shadow-lg shadow-emerald-500/15 dark:shadow-emerald-950/30 ring-4 ring-emerald-50 dark:ring-emerald-950/20 shrink-0">
                        <IconBook className="w-6 h-6" />
                        <div className="absolute inset-0 bg-emerald-500 rounded-2xl blur-lg opacity-25 -z-10" />
                    </div>

                    <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight leading-none">
                                Buku Besar
                            </h2>
                            <span className="text-[9px] px-2 py-0.5 rounded-full font-extrabold bg-emerald-55 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/30 uppercase tracking-wider shadow-sm">
                                General Ledger
                            </span>
                        </div>
                        <p className="text-xs text-slate-450 dark:text-slate-500 leading-relaxed max-w-xl">
                            Riwayat pencatatan transaksi Debit & Kredit per pos akun (Jurnal Umum & Jurnal Penyesuaian).
                        </p>
                    </div>
                </div>
            </div>

            {/* Compact Filter Toolbar Card */}
            <FormProvider {...methods}>
                <div className="bg-white/80 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/50 dark:border-slate-800/60 shadow-sm rounded-3xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300">
                    {/* Left Side: Date Filters (Dari & Sampai) */}
                    <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap w-full md:w-auto">
                        <div id="bb-filter-from" className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dari:</span>
                            <FormDatePicker
                                name="from"
                                size="sm"
                                className="w-[125px] sm:w-[135px]"
                            />
                        </div>
                        <div id="bb-filter-to" className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sampai:</span>
                            <FormDatePicker
                                name="to"
                                size="sm"
                                className="w-[125px] sm:w-[135px]"
                            />
                        </div>
                    </div>

                    {/* Right Side: Account Selector (CoA) */}
                    <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">Akun:</span>
                        <div id="bb-filter-coa" className="w-full sm:w-[240px]">
                            <FormCoaPicker
                                name="coaUid"
                                placeholder="Semua Akun"
                                dialogTitle="Filter Akun Buku Besar"
                                allowClear={true}
                                size="sm"
                            />
                        </div>
                    </div>
                </div>
            </FormProvider>

            {/* Table Entries Card */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 rounded-3xl shadow-sm p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-4">
                    <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                        Entri Buku Besar
                        {meta ? ` (${meta.total} entri)` : ""}
                    </h3>
                </div>

                <div id="bb-table">
                    <TooltipProvider delayDuration={150}>
                        <DataTable
                            columns={columns}
                            data={entries}
                            tableClassName="table-fixed"
                            isLoading={isLoading}
                            isFetching={isFetching}
                            emptyMessage="Tidak ada entri pada rentang tanggal ini."
                            page={page}
                            perPage={perPage}
                            onPageChange={setPage}
                            onPerPageChange={setPerPage}
                            meta={meta}
                            entityName="entri buku besar"
                            virtualize={true}
                            estimateRowHeight={48}
                            enableSortingRemoval={false}

                            // Server-side Sorting
                            sortBy={sortBy}
                            sortOrder={sortOrder}
                            onSortChange={(key, order) => {
                                if (key && order) {
                                    setSortBy(key);
                                    setSortOrder(order);
                                } else {
                                    setSortBy("transaction_date");
                                    setSortOrder("desc");
                                }
                                setPage(1);
                            }}
                        />
                    </TooltipProvider>
                </div>
            </section>

            <JournalTutorialController />
        </div>
    );
}
