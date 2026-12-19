"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { useDebounce } from "@/hooks/use-debounce";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { apiPost } from "@/shared/api/api-client";
import { getErrorMessage } from "@/shared/errors/api-error";
import { invalidatePricingQueries, invalidateProductMasterQueries } from "@/lib/cache-invalidation";
import { useQueryClient } from "@tanstack/react-query";
import {
    IconAdjustmentsHorizontal,
    IconLock,
    IconRefresh,
    IconSearch,
} from "@tabler/icons-react";
import { InfoTooltip } from "../shared/info-tooltip";
import {
    useCalculateBulkPriceRecommendations,
    useCostMappingBoard,
    useRadarPriceRecommendations,
} from "../../api/pricing-api";
import { RADAR_FILTER_TABS } from "../../constants/pricing-constants";
import type {
    ApplyProductPricePayload,
    ApplyProductPriceResponseData,
    BulkCalculatePayload,
    RadarActionFilter,
    RadarItem,
} from "../../types";
import type { ApiResponse } from "@/types/api";
import { BulkCalculateDialog } from "./bulk-calculate-dialog";
import { PriceRadarKpis } from "./price-radar-kpis";
import { PriceRadarTable } from "./price-radar-table";

export function PriceRadarPage() {
    const router = useAppRouter();
    const queryClient = useQueryClient();
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const hasViewPermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_products") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "view_production") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const canCalculate =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_products") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const hasManageProducts =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_products");
    const branchCanEditPrice = useBranchPolicy("branch_can_edit_product_price");
    const canApplyPrice = hasManageProducts && branchCanEditPrice;

    const [actionFilter, setActionFilter] = useState<RadarActionFilter>("all");
    const [searchInput, setSearchInput] = useState("");
    const debouncedSearch = useDebounce(searchInput, 300);

    const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
    const [calculatingUid, setCalculatingUid] = useState<string | null>(null);
    const [quickApplyTarget, setQuickApplyTarget] = useState<RadarItem | null>(null);
    const [isQuickApplying, setIsQuickApplying] = useState(false);

    const {
        data: radarRes,
        isLoading,
        isFetching,
    } = useRadarPriceRecommendations(
        { action: actionFilter, search: debouncedSearch },
        hasViewPermission,
    );
    const radar = radarRes?.data;

    const { data: mappingRes } = useCostMappingBoard(
        { lookback_days: radar?.settings.lookback_days ?? 30 },
        hasViewPermission,
    );
    const bulkMutation = useCalculateBulkPriceRecommendations();

    const handleBulkCalculate = async (payload: BulkCalculatePayload) => {
        try {
            const res = await bulkMutation.mutateAsync(payload);
            toast.success(
                `Berhasil menghitung ulang ${res.data.recalculated_count} produk.`,
            );
            setIsBulkDialogOpen(false);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menghitung ulang harga massal.");
        }
    };

    const handleQuickCalculateSingle = async (productUid: string) => {
        if (!canCalculate || calculatingUid) return;
        setCalculatingUid(productUid);
        try {
            await apiPost(ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_CALCULATE(productUid), {});
            invalidatePricingQueries(queryClient);
            toast.success("Rekomendasi harga produk berhasil diperbarui.");
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menghitung rekomendasi produk.");
        } finally {
            setCalculatingUid(null);
        }
    };

    const handleConfirmQuickApply = async () => {
        if (!quickApplyTarget || !quickApplyTarget.recommended_selling_price) return;
        setIsQuickApplying(true);
        try {
            await apiPost<ApiResponse<ApplyProductPriceResponseData>, ApplyProductPricePayload>(
                ENDPOINTS.PRICE_RECOMMENDATIONS.PRODUCT_APPLY(quickApplyTarget.product_uid),
                {
                    final_selling_price: quickApplyTarget.recommended_selling_price,
                },
            );
            invalidatePricingQueries(queryClient);
            invalidateProductMasterQueries(queryClient);
            toast.success(
                `Harga jual "${quickApplyTarget.nama}" diperbarui menjadi ${formatRupiah(
                    quickApplyTarget.recommended_selling_price,
                )}.`,
            );
            setQuickApplyTarget(null);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menerapkan harga jual produk.");
        } finally {
            setIsQuickApplying(false);
        }
    };

    if (!hasViewPermission) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat Radar Rekomendasi Harga."
                requiredPermission="view_products"
                showBackButton={true}
            />
        );
    }

    if (isLoading || !radar) {
        return (
            <div className="space-y-4 pb-28 sm:pb-8">
                <Skeleton className="h-24 w-full rounded-2xl" />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    <Skeleton className="h-28 rounded-2xl" />
                    <Skeleton className="h-28 rounded-2xl" />
                    <Skeleton className="h-28 rounded-2xl" />
                    <Skeleton className="h-28 rounded-2xl" />
                </div>
                <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
        );
    }

    const filterCounts: Record<RadarActionFilter, number> = {
        all: radar.summary.total_products,
        increase: radar.summary.increase,
        decrease: radar.summary.decrease,
        stable: radar.summary.stable,
        hold: radar.summary.hold,
        uncached: radar.summary.uncached,
    };

    return (
        <div className="space-y-3 pb-28 sm:pb-8">
            {/* Header */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                            Radar Rekomendasi Harga
                        </h1>
                        <InfoTooltip
                            ariaLabel="Info Radar Harga"
                            side="bottom"
                            content={`Menghitung Full Cost per unit secara berkala (${radar.settings.lookback_days} hari terakhir). Harga yang selisihnya di bawah ±${formatRupiah(radar.settings.min_change_threshold)} ditandai Stabil agar kasir tidak sering mengganti harga.`}
                        />
                    </div>
                    <p className="text-[11px] text-slate-500">
                        Periode{" "}
                        <strong className="text-slate-700">{radar.settings.lookback_days}h</strong>{" "}
                        · Batas stabil{" "}
                        <strong className="text-slate-700">
                            ±{formatRupiah(radar.settings.min_change_threshold)}
                        </strong>
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.push(ROUTES.ADMIN_PRICING_COST_MAPPINGS)}
                        className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold gap-1.5 cursor-pointer"
                    >
                        <IconAdjustmentsHorizontal size={15} />
                        <span>Pemetaan Biaya</span>
                    </Button>

                    {canCalculate && (
                        <Button
                            type="button"
                            onClick={() => setIsBulkDialogOpen(true)}
                            className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs"
                        >
                            <IconRefresh size={15} />
                            <span>Hitung Ulang Massal</span>
                        </Button>
                    )}
                </div>
            </div>

            {/* Branch restriction notice */}
            {hasManageProducts && !branchCanEditPrice && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
                    <IconLock size={15} className="text-amber-600 shrink-0" />
                    <span>
                        <strong>Kebijakan Pusat:</strong> Cabang hanya dapat melihat simulasi harga (ubah harga dinonaktifkan).
                    </span>
                </div>
            )}

            {/* KPIs */}
            <PriceRadarKpis
                summary={radar.summary}
                settings={radar.settings}
                costMapping={mappingRes?.data}
            />

            {/* DataTable with Unified Toolbar */}
            <PriceRadarTable
                items={radar.items}
                isLoading={isLoading}
                isFetching={isFetching}
                canCalculate={canCalculate}
                canApplyPrice={canApplyPrice}
                calculatingUid={calculatingUid}
                extraToolbarActions={
                    <div className="flex flex-wrap items-center gap-2 w-full">
                        <div className="relative w-full sm:w-64 shrink-0">
                            <IconSearch
                                size={14}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <Input
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Cari nama produk atau barcode..."
                                className="pl-8 h-9 text-xs md:text-xs rounded-xl border-slate-200 bg-slate-50/50"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {RADAR_FILTER_TABS.map((tab) => {
                                const isActive = actionFilter === tab.value;
                                return (
                                    <button
                                        key={tab.value}
                                        type="button"
                                        onClick={() => setActionFilter(tab.value)}
                                        className={`h-9 px-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                                            isActive
                                                ? "bg-emerald-600 text-white shadow-2xs"
                                                : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span
                                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                                                isActive
                                                    ? "bg-white/20 text-white"
                                                    : "bg-white text-slate-600"
                                            }`}
                                        >
                                            {filterCounts[tab.value]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                }
                onQuickCalculate={handleQuickCalculateSingle}
                onQuickApplyClick={setQuickApplyTarget}
            />

            {/* Bulk Calculate Dialog */}
            <BulkCalculateDialog
                open={isBulkDialogOpen}
                onOpenChange={setIsBulkDialogOpen}
                settings={radar.settings}
                isPending={bulkMutation.isPending}
                onConfirm={handleBulkCalculate}
            />

            {/* Quick Apply Confirm Dialog */}
            <ConfirmDialog
                open={Boolean(quickApplyTarget)}
                onOpenChange={(open) => {
                    if (!open) setQuickApplyTarget(null);
                }}
                title="Terapkan Harga Rekomendasi"
                description={
                    quickApplyTarget ? (
                        <div className="space-y-2 text-left text-xs text-slate-600">
                            <p>
                                Anda akan memperbarui harga jual aktif untuk{" "}
                                <strong className="text-slate-900">{quickApplyTarget.nama}</strong>:
                            </p>
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between font-mono">
                                <span className="text-slate-500">
                                    {formatRupiah(quickApplyTarget.current_selling_price)}
                                </span>
                                <span className="text-slate-400">→</span>
                                <span className="font-extrabold text-emerald-700 text-sm">
                                    {formatRupiah(quickApplyTarget.recommended_selling_price ?? 0)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        ""
                    )
                }
                confirmText="Ya, Terapkan Harga"
                cancelText="Batal"
                isLoading={isQuickApplying}
                onConfirm={handleConfirmQuickApply}
            />
        </div>
    );
}
