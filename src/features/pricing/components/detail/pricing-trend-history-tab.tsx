"use client";

import { useMemo, useState } from "react";
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { DataTable } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { formatToReadableDate } from "@/lib/date-utils";
import { useProductPriceHistory, useProductPriceLogs } from "../../api/pricing-api";
import {
    usePriceHistoryColumns,
    usePriceLogColumns,
} from "../../hooks/use-history-columns";
import type { ProductPriceLog, ProductPriceRecommendation } from "../../types";
import { InfoTooltip } from "../shared/info-tooltip";

interface PricingTrendHistoryTabProps {
    productUid: string;
    isActive: boolean;
}

export function PricingTrendHistoryTab({
    productUid,
    isActive,
}: PricingTrendHistoryTabProps) {
    const [historyPage, setHistoryPage] = useState(1);
    const [historyPerPage, setHistoryPerPage] = useState(10);
    const [logPage, setLogPage] = useState(1);
    const [logPerPage, setLogPerPage] = useState(10);

    const {
        data: historyRes,
        isLoading: isLoadingHistory,
        isFetching: isFetchingHistory,
    } = useProductPriceHistory(
        productUid,
        { page: historyPage, per_page: historyPerPage },
        isActive,
    );

    const {
        data: logsRes,
        isLoading: isLoadingLogs,
        isFetching: isFetchingLogs,
    } = useProductPriceLogs(
        productUid,
        { page: logPage, per_page: logPerPage },
        isActive,
    );

    const snapshots = useMemo(() => historyRes?.data ?? [], [historyRes?.data]);
    const historyMeta = historyRes?.meta;
    const priceLogs = logsRes?.data ?? [];
    const logMeta = logsRes?.meta;

    const historyColumns = usePriceHistoryColumns();
    const logColumns = usePriceLogColumns();

    const chartData = useMemo(() => {
        if (snapshots.length === 0) return [];
        return [...snapshots]
            .sort(
                (a, b) =>
                    new Date(a.calculated_at).getTime() -
                    new Date(b.calculated_at).getTime(),
            )
            .map((s) => ({
                tanggal: formatToReadableDate(s.calculated_at),
                fullCost: Number(s.full_cost_per_unit || 0),
                rekomendasi: Number(s.recommended_selling_price || 0),
                hargaBerlaku: Number(
                    s.applied_selling_price ?? s.current_selling_price ?? 0,
                ),
            }));
    }, [snapshots]);

    return (
        <div className="space-y-4">
            {/* Trend Chart Card */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-extrabold text-slate-900">
                        Grafik Pergeseran Full Cost vs Harga Jual
                    </h2>
                    <InfoTooltip
                        ariaLabel="Info Grafik Tren"
                        content="Memantau tren perubahan biaya penuh, harga saran, dan harga jual yang diterapkan antar periode."
                    />
                </div>

                {isLoadingHistory ? (
                    <Skeleton className="h-64 w-full rounded-xl" />
                ) : chartData.length < 2 ? (
                    <div className="h-44 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center text-center p-4">
                        <p className="text-xs font-bold text-slate-700">
                            Belum cukup titik data untuk menggambar garis tren
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1 max-w-md">
                            Grafik otomatis muncul setelah minimal 2 kali penghitungan atau penerapan rekomendasi harga tercatat.
                        </p>
                    </div>
                ) : (
                    <div className="w-full overflow-x-auto">
                        <div className="min-w-[460px] h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                    data={chartData}
                                    margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis
                                        dataKey="tanggal"
                                        tick={{ fontSize: 11, fill: "#64748b" }}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11, fill: "#64748b" }}
                                        tickFormatter={(v: number) =>
                                            `${Math.round(v / 1000)}rb`
                                        }
                                    />
                                    <Tooltip
                                        formatter={(value) => formatRupiah(Number(value ?? 0))}
                                        contentStyle={{
                                            borderRadius: "12px",
                                            border: "1px solid #e2e8f0",
                                            fontSize: "12px",
                                        }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                                    <Line
                                        type="monotone"
                                        dataKey="fullCost"
                                        name="Full Cost / Unit"
                                        stroke="#f59e0b"
                                        strokeWidth={2.5}
                                        dot={{ r: 4 }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="rekomendasi"
                                        name="Harga Saran"
                                        stroke="#10b981"
                                        strokeWidth={2.5}
                                        dot={{ r: 4 }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="hargaBerlaku"
                                        name="Harga Berlaku / Final"
                                        stroke="#3b82f6"
                                        strokeWidth={2}
                                        strokeDasharray="4 4"
                                        dot={{ r: 3 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            {/* Snapshot History DataTable */}
            <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900 px-1">
                    Riwayat Penghitungan Rekomendasi Harga
                </h3>
                <DataTable<ProductPriceRecommendation, unknown>
                    columns={historyColumns}
                    data={snapshots}
                    isLoading={isLoadingHistory}
                    isFetching={isFetchingHistory}
                    paginationMode="server"
                    page={historyPage}
                    perPage={historyPerPage}
                    onPageChange={setHistoryPage}
                    onPerPageChange={(n) => {
                        setHistoryPerPage(n);
                        setHistoryPage(1);
                    }}
                    meta={historyMeta}
                    entityName="riwayat"
                    virtualize={true}
                    estimateRowHeight={46}
                    maxHeight="400px"
                    showViewToggle={true}
                    emptyMessage="Belum ada riwayat penghitungan harga untuk produk ini."
                />
            </div>

            {/* Multi-Store Price Logs DataTable */}
            <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900 px-1">
                    Log Perubahan Harga &amp; Modal Rata-rata Toko
                </h3>
                <DataTable<ProductPriceLog, unknown>
                    columns={logColumns}
                    data={priceLogs}
                    isLoading={isLoadingLogs}
                    isFetching={isFetchingLogs}
                    paginationMode="server"
                    page={logPage}
                    perPage={logPerPage}
                    onPageChange={setLogPage}
                    onPerPageChange={(n) => {
                        setLogPerPage(n);
                        setLogPage(1);
                    }}
                    meta={logMeta}
                    entityName="log harga"
                    virtualize={true}
                    estimateRowHeight={46}
                    maxHeight="400px"
                    showViewToggle={true}
                    emptyMessage="Belum ada log perubahan harga untuk toko ini."
                />
            </div>
        </div>
    );
}
