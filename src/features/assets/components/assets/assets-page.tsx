"use client";

import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { hasPermission, hasRole } from "@/constants/roles";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { Button } from "@/components/ui/button";
import {
    IconBuildingWarehouse,
    IconPlus,
    IconRefresh,
    IconLayersLinked,
} from "@tabler/icons-react";
import { useAssets, useAssetSummary } from "../../api/assets-api";
import { useAssetCategories } from "../../api/asset-categories-api";
import { AssetMetricsSummary } from "./asset-metrics-summary";
import { AssetFilterToolbar } from "./asset-filter-toolbar";
import { AssetTable } from "./asset-table";
import { AssetFormDialog } from "./asset-form-dialog";
import { AssetDetailSheet } from "./asset-detail-sheet";
import { AssetBulkPenyusutanDialog } from "./asset-bulk-penyusutan-dialog";
import { AssetSellDialog } from "./asset-sell-dialog";
import type { Asset, AssetFilterParams } from "../../types";
import { AssetsTutorialController } from "../../tutorial/components/assets-tutorial-controller";
import { MOCK_ASSETS } from "../../tutorial/constants/assets-tutorial-constants";
import { useAssetsTutorialStore } from "@/stores/assets-tutorial-store";

export function AssetsPage() {
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const hasViewAssets =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "view_assets") ||
        hasPermission(userRoles, userPermissions, "manage_assets") ||
        hasPermission(userRoles, userPermissions, "view_reports") ||
        hasPermission(userRoles, userPermissions, "manage_settings");
    const canManageAssets =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_assets");

    const [filters, setFilters] = useState<AssetFilterParams>({
        page: 1,
        per_page: 50,
    });

    const filterMethods = useForm<AssetFilterParams>({
        defaultValues: {
            search: "",
            asset_category_uid: "all",
            status: "all",
            sumber_perolehan: "all",
            date_start: "",
            date_end: "",
        },
    });

    const { data: assetsData, isLoading, isFetching, refetch } = useAssets(filters, {
        enabled: hasViewAssets,
    });
    const { data: summary, isLoading: isLoadingSummary } = useAssetSummary({
        enabled: hasViewAssets,
    });
    const { data: categories = [] } = useAssetCategories({
        enabled: hasViewAssets,
    });

    // Dialog States
    const [isFormDialogOpen, setIsFormDialogOpen] = useState<boolean>(false);
    const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

    const [isDetailSheetOpen, setIsDetailSheetOpen] = useState<boolean>(false);
    const [selectedAssetUid, setSelectedAssetUid] = useState<string | null>(null);
    const [detailMode, setDetailMode] = useState<"history" | "form">("history");

    const [isBulkPenyusutanOpen, setIsBulkPenyusutanOpen] = useState<boolean>(false);
    const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState<boolean>(false);
    const [assetToDelete, setAssetToDelete] = useState<Asset | null>(null);

    const [isSellDialogOpen, setIsSellDialogOpen] = useState<boolean>(false);
    const [selectedSellAsset, setSelectedSellAsset] = useState<Asset | null>(null);

    // Tutorial: mock fallback when table is empty
    const isTutorialRunning = useAssetsTutorialStore((state) => state.isRunning);
    const serverAssets = assetsData?.data || [];
    const displayAssets = isTutorialRunning && serverAssets.length === 0 ? MOCK_ASSETS : serverAssets;
    const sampleAsset = displayAssets[0] || null;

    // Handlers
    const handleFilterSubmit = useCallback((values: AssetFilterParams) => {
        setFilters((prev) => ({
            ...prev,
            page: 1,
            search: values.search?.trim() ? values.search.trim() : undefined,
            asset_category_uid:
                !values.asset_category_uid || values.asset_category_uid === "all"
                    ? undefined
                    : values.asset_category_uid,
            status: !values.status || values.status === "all" ? undefined : values.status,
            sumber_perolehan:
                !values.sumber_perolehan || values.sumber_perolehan === "all"
                    ? undefined
                    : values.sumber_perolehan,
            date_start: values.date_start || undefined,
            date_end: values.date_end || undefined,
        }));
    }, []);

    const handleFilterReset = useCallback(() => {
        filterMethods.reset({
            search: "",
            asset_category_uid: "all",
            status: "all",
            sumber_perolehan: "all",
            date_start: "",
            date_end: "",
        });
        setFilters({
            page: 1,
            per_page: 50,
        });
    }, [filterMethods]);

    const handleCreateClick = () => {
        setEditingAsset(null);
        setIsFormDialogOpen(true);
    };

    const handleEditClick = (asset: Asset) => {
        setEditingAsset(asset);
        setIsFormDialogOpen(true);
    };

    const handleDetailClick = (asset: Asset) => {
        setSelectedAssetUid(asset.uid);
        setDetailMode("history");
        setIsDetailSheetOpen(true);
    };

    const handleDepreciateClick = (asset: Asset) => {
        setSelectedAssetUid(asset.uid);
        setDetailMode("form");
        setIsDetailSheetOpen(true);
    };

    const handleSellClick = (asset: Asset) => {
        setSelectedSellAsset(asset);
        setIsSellDialogOpen(true);
    };

    if (!hasViewAssets) {
        return (
            <AccessDeniedState
                description="Anda tidak memiliki izin untuk melihat atau mengelola data aset perusahaan."
                requiredPermission="view_assets"
            />
        );
    }

    return (
        <div className="space-y-4 pb-28 sm:pb-8">
            {/* Header Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl shadow-xs">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl border border-indigo-100 dark:border-indigo-900/40">
                        <IconBuildingWarehouse className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                            Manajemen Aset Perusahaan
                        </h1>
                        <p className="text-xs text-slate-500">
                            Kelola inventaris aset tetap, kapitalisasi modal, penyusutan periodik, dan nilai buku akuntansi.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => refetch()}
                        disabled={isLoading || isFetching}
                        className="h-8.5 px-3 text-xs rounded-xl border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 shadow-xs cursor-pointer"
                    >
                        <IconRefresh
                            className={`w-3.5 h-3.5 mr-1 ${isFetching ? "animate-spin" : ""}`}
                        />
                        Segarkan
                    </Button>

                    {canManageAssets && (
                        <>
                            <Button
                                id="btn-susut-bulk"
                                type="button"
                                variant="outline"
                                onClick={() => setIsBulkPenyusutanOpen(true)}
                                className="h-8.5 px-3 text-xs font-bold border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100/60 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                            >
                                <IconLayersLinked className="w-4 h-4 text-amber-500" />
                                <span>Penyusutan Multiple</span>
                            </Button>

                            <Button
                                id="btn-catat-aset"
                                onClick={handleCreateClick}
                                className="h-8.5 px-3.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                            >
                                <IconPlus className="w-4 h-4" />
                                <span>Catat Aset Baru</span>
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Metrics Summary Tiles */}
            <AssetMetricsSummary summary={summary} isLoading={isLoadingSummary} />

            {/* Main Table & Filter Container */}
            <div className="space-y-3">
                {/* Reusable Filter Form */}
                <AssetFilterToolbar
                    methods={filterMethods}
                    onSubmit={handleFilterSubmit}
                    onReset={handleFilterReset}
                    categories={categories}
                />

                {/* Table */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden p-3.5">
                    <AssetTable
                        assets={displayAssets}
                        canManage={canManageAssets}
                        page={filters.page || 1}
                        perPage={filters.per_page || 50}
                        meta={assetsData?.meta}
                        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
                        onPerPageChange={(per_page) => setFilters((prev) => ({ ...prev, per_page, page: 1 }))}
                        onDetail={handleDetailClick}
                        onDepreciate={handleDepreciateClick}
                        onSell={handleSellClick}
                        onEdit={handleEditClick}
                        isLoading={isLoading}
                        isFetching={isFetching}
                        onRefetch={refetch}
                        isConfirmOpen={isConfirmDeleteOpen}
                        onConfirmOpenChange={setIsConfirmDeleteOpen}
                        assetToDelete={assetToDelete}
                        onAssetToDeleteChange={setAssetToDelete}
                    />
                </div>
            </div>

            {/* Dialog: Create / Edit Asset */}
            <AssetFormDialog
                key={isFormDialogOpen ? (editingAsset?.uid ?? "create-dialog") : "closed-dialog"}
                open={isFormDialogOpen}
                onOpenChange={setIsFormDialogOpen}
                editingAsset={editingAsset}
                categories={categories}
            />

            {/* Dialog: Bulk Asset Depreciation */}
            <AssetBulkPenyusutanDialog
                key={isBulkPenyusutanOpen ? "bulk-open" : "bulk-closed"}
                open={isBulkPenyusutanOpen}
                onOpenChange={setIsBulkPenyusutanOpen}
                activeAssets={displayAssets}
            />

            {/* Modal: Asset Detail & In-Dialog Depreciation History/Form */}
            <AssetDetailSheet
                key={isDetailSheetOpen ? `${selectedAssetUid}-${detailMode}` : "detail-closed"}
                open={isDetailSheetOpen}
                onOpenChange={setIsDetailSheetOpen}
                assetUid={selectedAssetUid}
                initialMode={detailMode}
                canManage={canManageAssets}
                onSell={handleSellClick}
            />

            {/* Dialog: Sell / Dispose Asset */}
            <AssetSellDialog
                key={isSellDialogOpen ? `sell-${selectedSellAsset?.uid}` : "sell-closed"}
                open={isSellDialogOpen}
                onOpenChange={setIsSellDialogOpen}
                asset={selectedSellAsset}
                onSuccess={() => {
                    refetch();
                }}
            />

            {/* Tutorial Controller */}
            <AssetsTutorialController
                setIsCreateDialogOpen={(open) => {
                    if (open) setEditingAsset(null);
                    setIsFormDialogOpen(open);
                }}
                setIsEditDialogOpen={(open) => {
                    if (open) setEditingAsset(sampleAsset);
                    setIsFormDialogOpen(open);
                }}
                setEditingAsset={setEditingAsset}
                setIsDetailSheetOpen={setIsDetailSheetOpen}
                setDetailSheetMode={setDetailMode}
                setSelectedAssetForDetail={(asset) => setSelectedAssetUid(asset?.uid ?? null)}
                setIsBulkDialogOpen={setIsBulkPenyusutanOpen}
                setIsConfirmDeleteDialogOpen={setIsConfirmDeleteOpen}
                setAssetToDelete={setAssetToDelete}
                setIsSellDialogOpen={setIsSellDialogOpen}
                setSelectedSellAsset={setSelectedSellAsset}
                sampleAsset={sampleAsset}
            />
        </div>
    );
}
