"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/skeleton";
import { TruncatedText } from "@/components/ui/truncated-text";
import { hasPermission, hasRole } from "@/constants/roles";
import { ROUTES } from "@/constants/routes";
import { OPNAME_STATUS, OPNAME_STATUS_CLASSES, OPNAME_STATUS_LABELS } from "@/constants/stock";
import { useBrands } from "@/features/master/brands/api/brands-api";
import { useCategories } from "@/features/master/categories/api/categories-api";
import { useAppRouter } from "@/hooks/use-app-router";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import { useDebounce } from "@/hooks/use-debounce";
import { formatToReadableDateTime } from "@/lib/date-utils";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import {
    IconAlertTriangle,
    IconArrowLeft,
    IconBarcode,
    IconCategory,
    IconCheck,
    IconEdit,
    IconFileDescription,
    IconSearch,
    IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useSession } from "next-auth/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
    useActivityLogs,
    useFinalizeOpname,
    useOpnameDetail,
    useOpnameItems,
} from "../api/stock-api";
import type { OpnameItem } from "../types";
import { OpnameDetailItemCard } from "./opname-detail/opname-detail-item-card";
import { OpnameDetailSidebar } from "./opname-detail/opname-detail-sidebar";
import { OpnameProgressCard } from "./opname-detail/opname-progress-card";
import { OpnameStatsCards } from "./opname-items-page/opname-stats-cards";
import type { OpnameSelisihFilter } from "@/stores/opname-items-store";

interface OpnameDetailPageProps {
    opnameId: string;
}

function OpnameDetailSkeleton() {
    return (
        <div className="space-y-3.5 sm:space-y-4 max-w-7xl mx-auto pb-28 sm:pb-8 animate-pulse">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                    <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                    <div className="space-y-1.5">
                        <Skeleton className="h-4.5 w-56" />
                        <Skeleton className="h-3 w-40" />
                    </div>
                </div>
                <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
                    <Skeleton className="h-10 sm:h-9 w-full sm:w-28 rounded-xl" />
                    <Skeleton className="h-10 sm:h-9 w-full sm:w-28 rounded-xl" />
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Array.from({ length: 4 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-14 rounded-xl" />
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
                <div className="lg:col-span-8">
                    <Skeleton className="h-96 rounded-2xl" />
                </div>
                <div className="lg:col-span-4 space-y-3.5">
                    <Skeleton className="h-36 rounded-2xl" />
                    <Skeleton className="h-64 rounded-2xl" />
                </div>
            </div>
        </div>
    );
}

export function OpnameDetailPage({ opnameId }: OpnameDetailPageProps) {
    const router = useAppRouter();
    const queryClient = useQueryClient();
    const { data: session } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];
    const hasManageInventory =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_inventory");
    const canStockOpname = useBranchPolicy("branch_can_stock_opname");
    const canMutateOpname = hasManageInventory && canStockOpname;

    const [itemsPage, setItemsPage] = useState(1);
    const [perPage, setPerPage] = useState(25);
    const [searchInput, setSearchInput] = useState("");
    const debouncedSearch = useDebounce(searchInput.trim(), 300);
    const [filterSelisih, setFilterSelisih] = useState<OpnameSelisihFilter>("all");
    const [sortBy, setSortBy] = useState<string | undefined>("nama");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc" | undefined>("asc");
    const [showClassification, setShowClassification] = useState(false);
    const [isConfirmFinalizeOpen, setIsConfirmFinalizeOpen] = useState(false);

    const { data: opname, isLoading: isDetailLoading, error } = useOpnameDetail(opnameId);

    const { data: itemsData, isLoading: isItemsLoading, isFetching: isItemsFetching } = useOpnameItems(
        opnameId,
        {
            page: itemsPage,
            per_page: perPage,
            search: debouncedSearch || undefined,
            filter_selisih: filterSelisih !== "all" ? filterSelisih : undefined,
            sort_by: sortBy,
            sort_order: sortOrder,
        }
    );

    const { data: logsData, isLoading: isLogsLoading } = useActivityLogs(
        { search: opname?.nomor_opname || undefined },
        { enabled: Boolean(opname?.nomor_opname) }
    );

    // Lazy-load master category/brand maps only when user opens Kategori & Brand
    const { data: categoriesRes } = useCategories(
        { per_page: 500 },
        { enabled: showClassification }
    );
    const { data: brandsRes } = useBrands(
        { per_page: 500 },
        { enabled: showClassification }
    );

    const categoryMap = useMemo(() => {
        const map = new Map<string, string>();
        if (categoriesRes?.data) {
            for (const c of categoriesRes.data) {
                map.set(String(c.uid), c.nama);
            }
        }
        return map;
    }, [categoriesRes]);

    const brandMap = useMemo(() => {
        const map = new Map<string, string>();
        if (brandsRes?.data) {
            for (const b of brandsRes.data) {
                map.set(String(b.uid), b.nama);
            }
        }
        return map;
    }, [brandsRes]);

    const finalizeOpname = useFinalizeOpname();
    const logs = logsData?.data || [];

    const handleFinalize = async () => {
        try {
            await finalizeOpname.mutateAsync(opnameId);
            toast.success("Proses finalisasi stock opname dimulai di latar belakang!");
            queryClient.invalidateQueries({
                queryKey: queryKeys.inventory.opnameDetail(opnameId),
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.inventory.opnames(),
            });
        } catch (err: unknown) {
            const errObj = err as { message?: string };
            toast.error(errObj.message || "Gagal memfinalisasi stock opname.");
        } finally {
            setIsConfirmFinalizeOpen(false);
        }
    };

    const summary = itemsData?.summary;
    const totalCount = summary?.total_count ?? itemsData?.meta?.total ?? opname?.items_count ?? 0;
    const matchCount = summary?.match_count ?? 0;
    const positiveCount = summary?.positive_count ?? 0;
    const negativeCount = summary?.negative_count ?? 0;

    const columns = useMemo<ColumnDef<OpnameItem>[]>(() => {
        const coreColumns: ColumnDef<OpnameItem>[] = [
            {
                accessorKey: "nama",
                header: "Nama Produk",
                enableSorting: true,
                size: 240,
                cell: ({ row }) => {
                    const item = row.original;
                    const name = item.nama || item.product?.nama || `Produk ID: ${item.product_uid}`;
                    const barcode = item.barcode || item.product?.barcode || null;
                    return (
                        <div className="flex flex-col py-0.5 min-w-0 max-w-[240px]">
                            <TruncatedText
                                text={name}
                                className="text-xs font-bold text-slate-900 leading-tight block"
                            />
                            {barcode && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[9.5px] text-slate-400 bg-slate-50 px-1 py-0.2 rounded mt-0.5 w-fit">
                                    <IconBarcode size={11} className="opacity-70" />
                                    {barcode}
                                </span>
                            )}
                        </div>
                    );
                },
            },
            {
                accessorKey: "stok_sistem",
                header: "Stok Sistem",
                enableSorting: true,
                size: 104,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono text-slate-500 text-xs whitespace-nowrap",
                },
                cell: ({ row }) => `${row.original.stok_sistem} pcs`,
            },
            {
                accessorKey: "stok_fisik",
                header: "Stok Fisik",
                enableSorting: true,
                size: 104,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-mono text-slate-800 font-bold text-xs whitespace-nowrap",
                },
                cell: ({ row }) => `${row.original.stok_fisik} pcs`,
            },
            {
                accessorKey: "selisih",
                header: "Selisih",
                enableSorting: true,
                size: 98,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right whitespace-nowrap",
                },
                cell: ({ row }) => {
                    const diff = (Number(row.original.stok_fisik) || 0) - (Number(row.original.stok_sistem) || 0);
                    return (
                        <span
                            className={cn(
                                "inline-block font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md whitespace-nowrap",
                                diff === 0
                                    ? "bg-slate-100 text-slate-500"
                                    : diff > 0
                                      ? "bg-blue-50 text-blue-700 border border-blue-100"
                                      : "bg-rose-50 text-rose-700 border border-rose-100"
                            )}
                        >
                            {diff > 0 ? `+${diff}` : diff} pcs
                        </span>
                    );
                },
            },
            {
                accessorKey: "alasan",
                header: "Alasan Selisih",
                enableSorting: false,
                size: 165,
                cell: ({ row }) => (
                    <TruncatedText
                        text={row.original.alasan || "—"}
                        className="text-xs text-slate-600 italic block max-w-[165px]"
                    />
                ),
            },
        ];

        if (!showClassification) {
            return coreColumns;
        }

        const classificationColumns: ColumnDef<OpnameItem>[] = [
            {
                accessorKey: "category_name",
                header: "Kategori",
                enableSorting: false,
                size: 135,
                cell: ({ row }) => {
                    const item = row.original;
                    const catName =
                        item.category_name ||
                        (item.category_uid && categoryMap.get(String(item.category_uid))) ||
                        item.category?.nama ||
                        item.product?.category?.nama;
                    return (
                        <TruncatedText
                            text={catName || "—"}
                            className="text-xs text-slate-600 block max-w-[135px]"
                        />
                    );
                },
            },
            {
                accessorKey: "brand_name",
                header: "Brand",
                enableSorting: false,
                size: 130,
                cell: ({ row }) => {
                    const item = row.original;
                    const brandName =
                        item.brand_name ||
                        (item.brand_uid && brandMap.get(String(item.brand_uid))) ||
                        item.brand?.nama ||
                        item.product?.brand?.nama;
                    return (
                        <TruncatedText
                            text={brandName || "—"}
                            className="text-xs text-slate-600 block max-w-[130px]"
                        />
                    );
                },
            },
        ];

        return [...coreColumns, ...classificationColumns];
    }, [brandMap, categoryMap, showClassification]);

    if (isDetailLoading) {
        return <OpnameDetailSkeleton />;
    }

    if (error || !opname) {
        return (
            <div className="p-8 text-center bg-white border border-slate-100 rounded-2xl shadow-sm max-w-md mx-auto mt-12">
                <p className="text-sm font-bold text-slate-800">Error</p>
                <p className="text-xs text-slate-400 mt-1">
                    Stock opname tidak ditemukan atau terjadi kesalahan saat memuat data.
                </p>
                <Button
                    onClick={() => router.push(ROUTES.ADMIN_STOCK)}
                    className="mt-4 bg-slate-800 hover:bg-slate-900 text-white text-xs rounded-xl"
                >
                    Kembali ke Daftar Stock
                </Button>
            </div>
        );
    }

    const itemsList = itemsData?.data || [];

    return (
        <div className="space-y-3.5 sm:space-y-4 max-w-7xl mx-auto pb-28 sm:pb-8">
            {/* Compact Header Area */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <Button
                        type="button"
                        onClick={() => router.push(ROUTES.ADMIN_STOCK)}
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 shrink-0 rounded-xl border-slate-200 text-slate-500 hover:text-slate-900 bg-white cursor-pointer"
                        title="Kembali ke Daftar Stock"
                    >
                        <IconArrowLeft size={16} />
                    </Button>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                                Opname #{opname.nomor_opname}
                            </h2>
                            <span
                                className={cn(
                                    "px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0",
                                    OPNAME_STATUS_CLASSES[opname.status] || "bg-amber-50 text-amber-700 border-amber-100"
                                )}
                            >
                                {OPNAME_STATUS_LABELS[opname.status]}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {formatToReadableDateTime(opname.created_at)} · {opname.user?.name || "System"}
                        </p>
                    </div>
                </div>

                {opname.status === OPNAME_STATUS.DRAFT && canMutateOpname && (
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                        <Button
                            onClick={() => router.push(`/admin/inventory/stock-opname/${opname.uid}/items`)}
                            variant="outline"
                            className="h-10 sm:h-9 w-full sm:w-auto justify-center border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 bg-white font-bold text-xs px-3 rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                            <IconEdit size={14} />
                            <span>Edit Barang</span>
                        </Button>
                        <Button
                            onClick={() => setIsConfirmFinalizeOpen(true)}
                            className="h-10 sm:h-9 w-full sm:w-auto justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 shadow-xs rounded-xl flex items-center gap-1.5 cursor-pointer border-none"
                        >
                            <IconCheck size={14} />
                            <span>Finalisasi</span>
                        </Button>
                    </div>
                )}
            </div>

            {/* Reused Compact KPI Summary Cards */}
            <OpnameStatsCards
                totalCount={totalCount}
                matchCount={matchCount}
                positiveCount={positiveCount}
                negativeCount={negativeCount}
                isLoading={isItemsLoading}
                activeFilter={filterSelisih}
                onFilterChange={(nextFilter) => {
                    setFilterSelisih(nextFilter);
                    setItemsPage(1);
                }}
            />

            {/* Processing State Progress Card */}
            {opname.status === OPNAME_STATUS.PROCESSING && (
                <OpnameProgressCard uid={opname.uid} />
            )}

            {/* Core Interaction Grid: Table First, Info & Logs in Right Sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-start">
                {/* Items Table (Col-8) */}
                <div className="lg:col-span-8 min-w-0">
                    <DataTable
                        columns={columns}
                        data={itemsList}
                        isLoading={isItemsLoading}
                        isFetching={isItemsFetching}
                        emptyMessage={
                            debouncedSearch
                                ? "Tidak ada barang yang cocok dengan pencarian."
                                : "Tidak ada item tercatat."
                        }
                        page={itemsPage}
                        perPage={perPage}
                        onPageChange={setItemsPage}
                        onPerPageChange={(nextPerPage) => {
                            setPerPage(nextPerPage);
                            setItemsPage(1);
                        }}
                        meta={itemsData?.meta}
                        entityName="item"
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSortChange={(by, order) => {
                            setSortBy(by);
                            setSortOrder(order);
                            setItemsPage(1);
                        }}
                        virtualize={itemsList.length > 30}
                        estimateRowHeight={52}
                        maxHeight="62vh"
                        showViewToggle={true}
                        gridClassName="grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 sm:p-3"
                        extraToolbarActions={
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <IconFileDescription size={15} className="text-emerald-600 shrink-0" />
                                    <h3 className="text-xs font-bold text-slate-900">Daftar Barang</h3>
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                                        {totalCount.toLocaleString("id-ID")}
                                    </span>
                                </div>

                                <div className="relative w-40 sm:w-52">
                                    <IconSearch
                                        size={13}
                                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="text"
                                        value={searchInput}
                                        onChange={(e) => {
                                            setSearchInput(e.target.value);
                                            setItemsPage(1);
                                        }}
                                        placeholder="Cari barcode/nama..."
                                        className="h-7.5 w-full pl-7.5 pr-6.5 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-800 font-medium placeholder:text-slate-400 outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 transition-all"
                                    />
                                    {searchInput.trim().length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchInput("");
                                                setItemsPage(1);
                                            }}
                                            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                            title="Hapus pencarian"
                                        >
                                            <IconX size={12} />
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setFilterSelisih((prev) => (prev === "diff" ? "all" : "diff"));
                                        setItemsPage(1);
                                    }}
                                    aria-pressed={filterSelisih === "diff"}
                                    className={cn(
                                        "h-7.5 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0",
                                        filterSelisih === "diff"
                                            ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100/70"
                                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                                    )}
                                    title="Tampilkan hanya barang yang memiliki selisih"
                                >
                                    <IconAlertTriangle size={13} className="shrink-0" />
                                    <span className="whitespace-nowrap">Ada Selisih</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowClassification((prev) => !prev)}
                                    aria-pressed={showClassification}
                                    className={cn(
                                        "h-7.5 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0",
                                        showClassification
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
                                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                                    )}
                                    title="Tampilkan atau sembunyikan kolom Kategori & Brand"
                                >
                                    <IconCategory size={13} className="shrink-0" />
                                    <span className="whitespace-nowrap">Kategori &amp; Brand</span>
                                </button>
                            </div>
                        }
                        renderCardItem={(row) => {
                            const item = row.original;
                            const catName =
                                item.category_name ||
                                (item.category_uid && categoryMap.get(String(item.category_uid))) ||
                                item.category?.nama ||
                                item.product?.category?.nama;
                            const brandName =
                                item.brand_name ||
                                (item.brand_uid && brandMap.get(String(item.brand_uid))) ||
                                item.brand?.nama ||
                                item.product?.brand?.nama;

                            return (
                                <OpnameDetailItemCard
                                    key={item.uid}
                                    item={item}
                                    index={row.index}
                                    categoryName={catName || undefined}
                                    brandName={brandName || undefined}
                                    showClassification={showClassification}
                                />
                            );
                        }}
                    />
                </div>

                {/* Right Sidebar: Metadata, Notes & Activity Logs (Col-4) */}
                <div className="lg:col-span-4">
                    <OpnameDetailSidebar
                        opname={opname}
                        logs={logs}
                        isLogsLoading={isLogsLoading}
                    />
                </div>
            </div>

            {/* Confirm Finalize Dialog */}
            <ConfirmDialog
                open={isConfirmFinalizeOpen}
                onOpenChange={setIsConfirmFinalizeOpen}
                title="Finalisasi Perhitungan Fisik"
                description="Apakah Anda yakin ingin menyelesaikan stock opname ini? Stok produk di sistem akan secara otomatis disesuaikan secara permanen dengan stok fisik lapangan."
                confirmText="Ya, Selesaikan"
                cancelText="Batal"
                variant="primary"
                onConfirm={handleFinalize}
                isLoading={finalizeOpname.isPending}
            />
        </div>
    );
}
