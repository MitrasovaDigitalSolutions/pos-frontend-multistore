"use client";

import { CommandSelect, type CommandOption } from "@/components/ui/command-select";
import { DataTable } from "@/components/ui/data-table";
import { TruncatedText } from "@/components/ui/truncated-text";
import { cn } from "@/lib/utils";
import type { OpnameItem } from "@/features/stock/types";
import { useOpnameUIStore } from "@/stores/opname-items-store";
import { IconAlertTriangle, IconBarcode, IconCategory, IconLoader2, IconTag } from "@tabler/icons-react";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { OpnameItemMobileCard } from "./opname-item-mobile-card";
import { OpnameItemsSearchBar } from "./opname-items-search-bar";
import { OpnameQtyInput } from "./opname-qty-input";

interface OpnameItemsTableProps {
    items: OpnameItem[];
    meta?: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    isLoading?: boolean;
    isFetching?: boolean;
    categoryOptions: CommandOption[];
    brandOptions: CommandOption[];
    showClassification: boolean;
    onToggleClassification: () => void;
    onExpandClassification: () => void;
    isClassificationLoading?: boolean;
    onUpdateQty: (itemUid: string, qty: number) => void;
    onUpdateField: (itemUid: string, field: "alasan" | "brand_uid" | "category_uid", value: string | null) => void;
    onRemoveItem: (itemUid: string) => void;
    onFocusBarcode?: () => void;
    isSyncing?: boolean;
}

export function OpnameItemsTable({
    items,
    meta,
    isLoading = false,
    isFetching = false,
    categoryOptions,
    brandOptions,
    showClassification,
    onToggleClassification,
    onExpandClassification,
    isClassificationLoading = false,
    onUpdateQty,
    onUpdateField,
    onRemoveItem,
    onFocusBarcode,
    isSyncing = false,
}: OpnameItemsTableProps) {
    const page = useOpnameUIStore((state) => state.page);
    const setPage = useOpnameUIStore((state) => state.setPage);
    const perPage = useOpnameUIStore((state) => state.perPage);
    const setPerPage = useOpnameUIStore((state) => state.setPerPage);
    const filterSelisih = useOpnameUIStore((state) => state.filterSelisih);
    const setFilterSelisih = useOpnameUIStore((state) => state.setFilterSelisih);
    const sortBy = useOpnameUIStore((state) => state.sortBy);
    const sortOrder = useOpnameUIStore((state) => state.sortOrder);
    const setSorting = useOpnameUIStore((state) => state.setSorting);

    const columns = useMemo<ColumnDef<OpnameItem>[]>(() => {
        const coreColumns: ColumnDef<OpnameItem>[] = [
            {
                accessorKey: "nama",
                header: "Nama Produk",
                enableSorting: true,
                size: 260,
                cell: ({ row }) => {
                    const item = row.original;
                    const name = item.nama || item.product?.nama || "Produk";
                    const barcode = item.barcode || item.product?.barcode || null;
                    return (
                        <div id={`opname-item-${item.product_uid}`} className="flex flex-col py-0.5 min-w-0 max-w-[260px]">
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
                size: 108,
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
                size: 140,
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div id={row.index === 0 ? "opname-item-row-0-qty" : undefined} className="flex justify-center">
                            <OpnameQtyInput
                                itemUid={item.uid}
                                productUid={item.product_uid}
                                stokFisik={Number(item.stok_fisik) || 0}
                                onUpdateQty={onUpdateQty}
                                onFocusBarcode={onFocusBarcode}
                                size="sm"
                            />
                        </div>
                    );
                },
            },
            {
                accessorKey: "selisih",
                header: "Selisih",
                enableSorting: true,
                size: 104,
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right whitespace-nowrap",
                },
                cell: ({ row }) => {
                    const item = row.original;
                    const diff = (Number(item.stok_fisik) || 0) - (Number(item.stok_sistem) || 0);
                    return (
                        <span className={cn(
                            "inline-block font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md whitespace-nowrap",
                            diff === 0
                                ? "bg-slate-100 text-slate-500"
                                : diff > 0
                                    ? "bg-blue-50 text-blue-700 border border-blue-100"
                                    : "bg-rose-50 text-rose-700 border border-rose-100"
                        )}>
                            {diff > 0 ? `+${diff}` : diff} pcs
                        </span>
                    );
                },
            },
            {
                id: "input_alasan",
                accessorKey: "alasan",
                header: "Alasan Selisih",
                enableSorting: false,
                size: 180,
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div id={row.index === 0 ? "opname-item-row-0-reason" : undefined} className="w-full">
                            <input
                                key={`${item.uid}-${item.alasan ?? ""}`}
                                type="text"
                                defaultValue={item.alasan || ""}
                                placeholder="Alasan selisih..."
                                onBlur={(e) => {
                                    const val = e.target.value.trim();
                                    if (val !== (item.alasan || "")) {
                                        onUpdateField(item.uid, "alasan", val || null);
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        const val = (e.target as HTMLInputElement).value.trim();
                                        if (val !== (item.alasan || "")) {
                                            onUpdateField(item.uid, "alasan", val || null);
                                        }
                                        (e.target as HTMLInputElement).blur();
                                        onFocusBarcode?.();
                                    }
                                }}
                                className="h-7 w-full min-w-[120px] border border-slate-200 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600/20 rounded-md text-[11px] px-2 outline-none transition-all"
                            />
                        </div>
                    );
                },
            },
        ];

        if (!showClassification) {
            return coreColumns;
        }

        const classificationColumns: ColumnDef<OpnameItem>[] = [
            {
                id: "input_category_uid",
                accessorKey: "category_uid",
                header: "Kategori",
                enableSorting: false,
                size: 155,
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div className="w-34">
                            <CommandSelect
                                options={categoryOptions}
                                value={item.category_uid || ""}
                                onChange={(val) => onUpdateField(item.uid, "category_uid", val || null)}
                                placeholder={isClassificationLoading ? "Memuat..." : "Pilih Kategori"}
                                searchPlaceholder="Cari kategori..."
                                emptyMessage="Tidak ditemukan"
                                isLoading={isClassificationLoading}
                                size="sm"
                                leftIcon={<IconCategory size={12} className="text-slate-400" />}
                                className="h-7 text-[11px] bg-white border-slate-200"
                            />
                        </div>
                    );
                },
            },
            {
                id: "input_brand_uid",
                accessorKey: "brand_uid",
                header: "Brand",
                enableSorting: false,
                size: 145,
                cell: ({ row }) => {
                    const item = row.original;
                    return (
                        <div className="w-32">
                            <CommandSelect
                                options={brandOptions}
                                value={item.brand_uid || ""}
                                onChange={(val) => onUpdateField(item.uid, "brand_uid", val || null)}
                                placeholder={isClassificationLoading ? "Memuat..." : "Pilih Brand"}
                                searchPlaceholder="Cari brand..."
                                emptyMessage="Tidak ditemukan"
                                isLoading={isClassificationLoading}
                                size="sm"
                                leftIcon={<IconTag size={12} className="text-slate-400" />}
                                className="h-7 text-[11px] bg-white border-slate-200"
                            />
                        </div>
                    );
                },
            },
        ];

        return [...coreColumns, ...classificationColumns];
    }, [brandOptions, categoryOptions, isClassificationLoading, onFocusBarcode, onUpdateField, onUpdateQty, showClassification]);

    return (
        <div className="w-full">
            {/* Syncing Progress Banner */}
            {isSyncing && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-emerald-50/90 border border-b-0 border-emerald-100 rounded-t-xl text-emerald-800 text-xs font-semibold animate-in fade-in duration-200">
                    <div className="flex items-center gap-2">
                        <IconLoader2 size={14} className="animate-spin text-emerald-600 shrink-0" />
                        <span>Sedang menyinkronkan &amp; mengindeks data produk dari Excel...</span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-200/70 text-emerald-900 rounded-full shrink-0">
                        Memproses data...
                    </span>
                </div>
            )}

            <DataTable<OpnameItem, unknown>
                columns={columns}
                data={items}
                isLoading={isLoading || isSyncing}
                isFetching={isFetching}
                clientPagination={false}
                page={page}
                perPage={perPage}
                onPageChange={setPage}
                onPerPageChange={setPerPage}
                meta={meta}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSortChange={(by, order) => {
                    if (by && order) {
                        setSorting(by, order);
                    }
                }}
                virtualize={items.length > 30}
                estimateRowHeight={52}
                maxHeight="62vh"
                showViewToggle={true}
                gridClassName="grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 sm:p-3"
                extraToolbarActions={
                    <div className="flex items-center gap-2 flex-wrap">
                        <OpnameItemsSearchBar />
                        <button
                            type="button"
                            onClick={() =>
                                setFilterSelisih(filterSelisih === "diff" ? "all" : "diff")
                            }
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
                            onClick={onToggleClassification}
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
                emptyMessage="Belum ada barang dihitung. Gunakan scanner barcode atau upload Excel di atas."
                entityName="barang"
                onDelete={(item) => onRemoveItem(item.uid)}
                renderCardItem={(row) => (
                    <OpnameItemMobileCard
                        key={row.original.uid}
                        item={row.original}
                        index={row.index}
                        categoryOptions={categoryOptions}
                        brandOptions={brandOptions}
                        showClassification={showClassification}
                        onExpandClassification={onExpandClassification}
                        isClassificationLoading={isClassificationLoading}
                        onUpdateQty={onUpdateQty}
                        onUpdateField={onUpdateField}
                        onRemoveItem={onRemoveItem}
                        onFocusBarcode={onFocusBarcode}
                    />
                )}
            />
        </div>
    );
}
