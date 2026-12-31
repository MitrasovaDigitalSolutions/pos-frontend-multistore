"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useForm, useWatch } from "react-hook-form";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Scrollable } from "@/components/ui/scrollable";
import { FilterForm } from "@/components/forms/filter-form";
import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { DataTable } from "@/components/ui/data-table";
import { DataTableTextActionButton } from "@/components/ui/data-table-actions";
import type { Product } from "@/features/master/products/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { useDebounce } from "@/hooks/use-debounce";
import {
    IconPackage,
    IconPlus
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Show } from "@/components/ui/show";
import type { ColumnDef } from "@tanstack/react-table";

import { productLocalRepository } from "@/features/checkout/services/product-local-repository";
import {
    formatShortBatchNumber,
    getBatchExpiredDate,
    getBatchExpiryMeta,
    getBatchStock,
    getSortedFefoBatches,
} from "@/features/checkout/utils/batch-utils";

interface ProductSearchDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    products?: Product[];
    onAddProduct: (product: Product) => void;
    initialSearchQuery?: string;
}

interface ProductSearchFilterValues {
    search: string;
    category_uid: string;
    brand_uid: string;
    stock: string;
}

export function ProductSearchDialog({
    open,
    onOpenChange,
    products = [],
    onAddProduct,
    initialSearchQuery = "",
}: ProductSearchDialogProps) {
    const isInMemory = products && products.length > 0;

    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [sortBy, setSortBy] = useState<string | undefined>(undefined);
    const [sortOrder, setSortOrder] = useState<"asc" | "desc" | undefined>(undefined);
    const [isLoading, setIsLoading] = useState(!isInMemory);
    const [localData, setLocalData] = useState<{
        items: Product[];
        total: number;
    }>({ items: [], total: 0 });
    const [dbCategories, setDbCategories] = useState<Array<{ uid: string; nama: string }>>([]);
    const [dbBrands, setDbBrands] = useState<Array<{ uid: string; nama: string }>>([]);

    const methods = useForm<ProductSearchFilterValues>({
        defaultValues: {
            search: initialSearchQuery,
            category_uid: "all",
            brand_uid: "all",
            stock: "all",
        },
    });

    const searchQuery = useWatch({ control: methods.control, name: "search" }) || "";
    const debouncedSearchQuery = useDebounce(searchQuery, 250);
    const selectedCategory = useWatch({ control: methods.control, name: "category_uid" }) || "all";
    const selectedBrand = useWatch({ control: methods.control, name: "brand_uid" }) || "all";
    const stockFilter = useWatch({ control: methods.control, name: "stock" }) || "all";

    // Track previous open state to activate loading skeleton immediately on open
    const [prevOpen, setPrevOpen] = useState(open);
    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open && !isInMemory) {
            setIsLoading(true);
        }
    }

    // Track previous filters to reset page to 1 and show loading skeleton during render phase when a filter changes
    const [prevFilters, setPrevFilters] = useState({
        search: initialSearchQuery,
        category: "all",
        brand: "all",
        stock: "all",
    });

    if (
        debouncedSearchQuery !== prevFilters.search ||
        selectedCategory !== prevFilters.category ||
        selectedBrand !== prevFilters.brand ||
        stockFilter !== prevFilters.stock
    ) {
        setPrevFilters({
            search: debouncedSearchQuery,
            category: selectedCategory,
            brand: selectedBrand,
            stock: stockFilter,
        });
        setPage(1);
        if (!isInMemory) {
            setIsLoading(true);
        }
    }

    // Load distinct categories & brands from IndexedDB on dialog open
    useEffect(() => {
        if (open && !isInMemory) {
            productLocalRepository.getDistinctCategoriesAndBrands().then((res) => {
                setDbCategories(res.categories);
                setDbBrands(res.brands);
            });
        }
    }, [open, isInMemory]);

    // Query IndexedDB directly for paginated results when products array is not supplied
    useEffect(() => {
        let isCurrent = true;
        if (open && !isInMemory) {
            productLocalRepository
                .getPaginatedProductsLocal({
                    search: debouncedSearchQuery,
                    category_uid: selectedCategory,
                    brand_uid: selectedBrand,
                    stock: stockFilter,
                    page,
                    perPage,
                    sortBy,
                    sortOrder,
                })
                .then((res) => {
                    if (isCurrent) {
                        setLocalData({ items: res.items, total: res.total });
                        setIsLoading(false);
                    }
                })
                .catch((err) => {
                    console.error("Error querying local products:", err);
                    if (isCurrent) {
                        setIsLoading(false);
                    }
                });
        }
        return () => {
            isCurrent = false;
        };
    }, [open, isInMemory, debouncedSearchQuery, selectedCategory, selectedBrand, stockFilter, page, perPage, sortBy, sortOrder]);

    // Auto-focus search input after transition on mount
    useEffect(() => {
        const timer = setTimeout(() => {
            const inputEl = document.getElementById("search") as HTMLInputElement;
            inputEl?.focus();
        }, 150);
        return () => clearTimeout(timer);
    }, []);

    // Derive unique categories and brands from loaded products list (for complete offline compatibility)
    const categories = useMemo(() => {
        if (!isInMemory) return dbCategories;
        const unique = new Map<string, string>();
        products.forEach((p) => {
            if (p.status !== "active" || p.is_raw_material) return;
            if (p.category?.uid && p.category?.nama) {
                unique.set(p.category.uid, p.category.nama);
            }
        });
        return Array.from(unique.entries()).map(([uid, nama]) => ({ uid, nama }));
    }, [isInMemory, dbCategories, products]);

    const brands = useMemo(() => {
        if (!isInMemory) return dbBrands;
        const unique = new Map<string, string>();
        products.forEach((p) => {
            if (p.status !== "active" || p.is_raw_material) return;
            if (p.brand?.uid && p.brand?.nama) {
                unique.set(p.brand.uid, p.brand.nama);
            } else if (p.merek) {
                unique.set(p.merek, p.merek);
            }
        });
        return Array.from(unique.entries()).map(([uid, nama]) => ({ uid, nama }));
    }, [isInMemory, dbBrands, products]);

    const categoryOptions = useMemo(() => [
        { value: "all", label: "Semua Kategori" },
        ...categories.map((cat) => ({ value: cat.uid, label: cat.nama })),
    ], [categories]);

    const brandOptions = useMemo(() => [
        { value: "all", label: "Semua Brand" },
        ...brands.map((brand) => ({ value: brand.uid, label: brand.nama })),
    ], [brands]);

    const stockOptions = [
        { value: "all", label: "Semua Status" },
        { value: "available", label: "Tersedia / Ready" },
        { value: "low", label: "Stok Menipis (≤ 5)" },
        { value: "empty", label: "Habis (0)" },
    ];

    // Filter products locally in memory if array is supplied
    const filteredProducts = useMemo(() => {
        if (!isInMemory) return localData.items;
        return products.filter((p) => {
            if (p.status !== "active") return false;
            if (p.is_raw_material) return false;

            if (searchQuery.trim()) {
                const queryWords = searchQuery.toLowerCase().trim().split(/\s+/);
                const isMatch = queryWords.every((word) => {
                    const nameMatch = p.nama.toLowerCase().includes(word);
                    const barcodeMatch = p.barcode?.toLowerCase().includes(word) ?? false;
                    const brandMatch =
                        p.brand?.nama.toLowerCase().includes(word) ||
                        p.merek?.toLowerCase().includes(word) ||
                        false;
                    const batchMatch =
                        p.batches?.some((b) => b.batch_number?.toLowerCase().includes(word)) ?? false;

                    return nameMatch || barcodeMatch || brandMatch || batchMatch;
                });

                if (!isMatch) return false;
            }

            if (selectedCategory !== "all") {
                if (p.category_uid !== selectedCategory && p.category?.uid !== selectedCategory) {
                    return false;
                }
            }

            if (selectedBrand !== "all") {
                if (p.brand_uid !== selectedBrand && p.brand?.uid !== selectedBrand && p.merek !== selectedBrand) {
                    return false;
                }
            }

            if (stockFilter !== "all") {
                if (p.is_jasa) {
                    if (stockFilter !== "available") return false;
                } else {
                    if (stockFilter === "available" && p.stok <= 0) return false;
                    if (stockFilter === "low" && (p.stok <= 0 || p.stok > 5)) return false;
                    if (stockFilter === "empty" && p.stok > 0) return false;
                }
            }

            return true;
        });
    }, [isInMemory, localData.items, products, searchQuery, selectedCategory, selectedBrand, stockFilter]);

    const sortedFilteredProducts = useMemo(() => {
        if (!isInMemory) return filteredProducts;
        if (!sortBy || !sortOrder) return filteredProducts;
        const sorted = [...filteredProducts];
        const isDesc = sortOrder === "desc";
        sorted.sort((a, b) => {
            let valA: unknown;
            let valB: unknown;

            if (sortBy === "category.nama") {
                valA = a.category?.nama || "";
                valB = b.category?.nama || "";
            } else {
                valA = (a as unknown as Record<string, unknown>)[sortBy];
                valB = (b as unknown as Record<string, unknown>)[sortBy];
            }

            if (typeof valA === "number" && typeof valB === "number") {
                return isDesc ? valB - valA : valA - valB;
            }

            if (typeof valA === "string") valA = valA.toLowerCase();
            if (typeof valB === "string") valB = valB.toLowerCase();

            if (valA === undefined || valA === null) return isDesc ? -1 : 1;
            if (valB === undefined || valB === null) return isDesc ? 1 : -1;

            if (valA < valB) return isDesc ? 1 : -1;
            if (valA > valB) return isDesc ? -1 : 1;
            return 0;
        });
        return sorted;
    }, [isInMemory, filteredProducts, sortBy, sortOrder]);

    const totalItems = isInMemory ? sortedFilteredProducts.length : localData.total;
    const totalPages = Math.max(1, Math.ceil(totalItems / perPage));

    const displayProducts = useMemo(() => {
        if (!isInMemory) return localData.items;
        const start = (page - 1) * perPage;
        return sortedFilteredProducts.slice(start, start + perPage);
    }, [isInMemory, localData.items, sortedFilteredProducts, page, perPage]);

    const handleSelectProduct = useCallback((product: Product) => {
        if (!product.is_jasa && product.stok <= 0) return;
        onAddProduct(product);
        onOpenChange(false);
    }, [onAddProduct, onOpenChange]);

    const handleSortChange = useCallback((newSortBy: string | undefined, newSortOrder: "asc" | "desc" | undefined) => {
        if (!isInMemory) {
            setIsLoading(true);
        }
        setSortBy(newSortBy);
        setSortOrder(newSortOrder);
        setPage(1);
    }, [isInMemory]);

    const handlePageChange = useCallback((newPage: number) => {
        if (!isInMemory) {
            setIsLoading(true);
        }
        setPage(newPage);
    }, [isInMemory]);

    const handlePerPageChange = useCallback((newPerPage: number) => {
        if (!isInMemory) {
            setIsLoading(true);
        }
        setPerPage(newPerPage);
        setPage(1);
    }, [isInMemory]);

    const handleFilterReset = useCallback(() => {
        methods.reset({
            search: "",
            category_uid: "all",
            brand_uid: "all",
            stock: "all",
        });
        setPage(1);
        if (!isInMemory) {
            setIsLoading(true);
        }
        setTimeout(() => {
            const inputEl = document.getElementById("search") as HTMLInputElement;
            inputEl?.focus();
        }, 50);
    }, [methods, isInMemory]);

    const handleFilterSubmit = useCallback(() => {
        setPage(1);
        if (!isInMemory) {
            setIsLoading(true);
        }
    }, [isInMemory]);

    // Columns configuration for the reusable DataTable component
    const columns = useMemo<ColumnDef<Product>[]>(
        () => [
            {
                accessorKey: "nama",
                header: "Nama Produk",
                cell: ({ row }) => {
                    const p = row.original;
                    const sortedBatches = getSortedFefoBatches(p.batches);
                    const primaryBatch = sortedBatches[0] ?? null;
                    const expiryMeta = primaryBatch
                        ? getBatchExpiryMeta(getBatchExpiredDate(primaryBatch))
                        : null;

                    return (
                        <div className="flex flex-col gap-0.5 min-w-0 max-w-[200px] xs:max-w-[240px] sm:max-w-xs md:max-w-sm">
                            <span
                                className="font-bold text-slate-800 hover:text-emerald-700 transition-colors truncate block"
                                title={p.nama}
                            >
                                {p.nama}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {p.is_jasa && (
                                    <span className="text-[9px] font-extrabold px-1.5 py-0.2 bg-blue-50 text-blue-600 rounded shrink-0">
                                        JASA
                                    </span>
                                )}
                                {p.brand?.nama && (
                                    <span
                                        className="text-[9px] font-bold text-slate-400 bg-slate-100 px-1 py-px rounded truncate max-w-[120px]"
                                        title={p.brand.nama}
                                    >
                                        {p.brand.nama}
                                    </span>
                                )}
                                {primaryBatch && (
                                    <span
                                        className={cn(
                                            "inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.2 rounded border shrink-0 leading-none",
                                            expiryMeta?.status === "expired" || expiryMeta?.status === "danger"
                                                ? "bg-rose-50 text-rose-600 border-rose-200"
                                                : expiryMeta?.status === "warning"
                                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                                    : "bg-slate-100 text-slate-600 border-slate-200"
                                        )}
                                        title={sortedBatches
                                            .map(
                                                (b, idx) =>
                                                    `#${idx + 1} ${b.batch_number} (Stok: ${getBatchStock(b)}, ED: ${getBatchExpiredDate(b) || "-"})`
                                            )
                                            .join(" | ")}
                                    >
                                        <span
                                            className={cn(
                                                "w-1.5 h-1.5 rounded-full shrink-0",
                                                expiryMeta?.status === "expired" || expiryMeta?.status === "danger"
                                                    ? "bg-rose-500"
                                                    : expiryMeta?.status === "warning"
                                                        ? "bg-amber-500"
                                                        : "bg-emerald-500"
                                            )}
                                        />
                                        <strong className="font-bold">
                                            {formatShortBatchNumber(primaryBatch.batch_number)}
                                        </strong>
                                        {expiryMeta?.shortDate && (
                                            <span className="opacity-80">· ED {expiryMeta.shortDate}</span>
                                        )}
                                        {sortedBatches.length > 1 && (
                                            <span className="opacity-70">+{sortedBatches.length - 1}</span>
                                        )}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                },
            },
            {
                accessorKey: "barcode",
                header: "Barcode / SKU",
                cell: ({ row }) => (
                    <span
                        className="font-mono text-xs text-slate-600 truncate block max-w-[130px]"
                        title={row.original.barcode || ""}
                    >
                        {row.original.barcode || "-"}
                    </span>
                ),
                size: 140,
            },
            {
                accessorKey: "category.nama",
                header: "Kategori",
                cell: ({ row }) => (
                    <span
                        className="text-xs text-slate-500 truncate block max-w-[130px]"
                        title={row.original.category?.nama || ""}
                    >
                        {row.original.category?.nama || "-"}
                    </span>
                ),
                size: 140,
            },
            {
                accessorKey: "stok",
                header: "Stok",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right",
                },
                cell: ({ row }) => {
                    const p = row.original;
                    if (p.is_jasa) {
                        return (
                            <span className="text-xs font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">
                                Tersedia
                            </span>
                        );
                    }
                    const isLow = p.stok > 0 && p.stok <= 5;
                    const isEmpty = p.stok <= 0;
                    return (
                        <span
                            className={cn(
                                "text-xs font-bold font-mono px-2 py-0.5 rounded-full",
                                isEmpty && "bg-rose-50 text-rose-600",
                                isLow && "bg-amber-50 text-amber-600",
                                !isEmpty && !isLow && "bg-emerald-50 text-emerald-600"
                            )}
                        >
                            {p.stok} pcs
                        </span>
                    );
                },
                size: 100,
            },
            {
                accessorKey: "harga",
                header: "Harga Jual",
                meta: {
                    headerClassName: "text-right",
                    cellClassName: "text-right font-bold text-slate-800 font-mono text-xs",
                },
                cell: ({ row }) => {
                    const p = row.original;
                    const storeProduct = p.product_stores?.[0];
                    const hargaGrosir = p.harga_grosir ?? storeProduct?.harga_grosir;
                    const minQtyGrosir = p.min_qty_grosir ?? storeProduct?.min_qty_grosir;
                    const isGrosirFlag = p.is_grosir ?? storeProduct?.is_grosir;
                    const hasGrosir = Boolean(isGrosirFlag === true && hargaGrosir && minQtyGrosir);
                    return (
                        <div className="flex flex-col items-end">
                            <span className="font-bold text-slate-800">{formatRupiah(p.harga)}</span>
                            <Show.When isTrue={hasGrosir}>
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50/90 border border-emerald-200/80 px-1.5 py-0.5 rounded-md mt-0.5 whitespace-nowrap leading-none font-mono">
                                    Grosir: {formatRupiah(Number(hargaGrosir))}
                                </span>
                            </Show.When>
                        </div>
                    );
                },
                size: 140,
            },
            {
                id: "actions",
                header: "Aksi",
                meta: {
                    headerClassName: "text-center",
                    cellClassName: "text-center",
                },
                cell: ({ row }) => {
                    const p = row.original;
                    const hasStock = p.is_jasa || p.stok > 0;
                    return (
                        <DataTableTextActionButton
                            variant={hasStock ? "emerald" : "slate"}
                            onClick={(e) => {
                                e.stopPropagation();
                                handleSelectProduct(p);
                            }}
                            disabled={!hasStock}
                            icon={<IconPlus className="w-3.5 h-3.5" />}
                            className="mx-auto"
                        >
                            Pilih
                        </DataTableTextActionButton>
                    );
                },
                size: 90,
            },
        ],
        [handleSelectProduct]
    );

    return (
        <BaseDialog
            open={open}
            onOpenChange={onOpenChange}
            title={
                <div className="flex items-center gap-2">
                    <IconPackage className="text-emerald-500 w-5 h-5 animate-pulse" />
                    <span className="text-base font-bold text-slate-800">Cari Produk Selengkapnya</span>
                </div>
            }
            className="sm:max-w-5xl w-full max-h-[90dvh] md:max-h-[100dvh] flex flex-col"
        >
            <Scrollable className="flex-1 min-h-0 pr-1" orientation="vertical">
                <div className="flex flex-col gap-4 mt-2 pb-2">
                    {/* ─── Search & Quick Filters ─── */}
                    <FilterForm
                        methods={methods}
                        onSubmit={handleFilterSubmit}
                        onReset={handleFilterReset}
                        titleLabel="Filter Pencarian Produk"
                        className="my-1 border-slate-100"
                        cols={4}
                    >
                        <FormInput<ProductSearchFilterValues>
                            name="search"
                            label="Cari Nama/Barcode/Batch"
                            placeholder="Masukkan kata kunci..."
                        />
                        <FormSelect<ProductSearchFilterValues>
                            name="category_uid"
                            label="Kategori"
                            options={categoryOptions}
                            placeholder="Semua Kategori"
                        />
                        <FormSelect<ProductSearchFilterValues>
                            name="brand_uid"
                            label="Brand / Merek"
                            options={brandOptions}
                            placeholder="Semua Brand"
                        />
                        <FormSelect<ProductSearchFilterValues>
                            name="stock"
                            label="Ketersediaan"
                            options={stockOptions}
                            placeholder="Semua Status"
                        />
                    </FilterForm>

                    {/* ─── Product Results List (Table via DataTable) ─── */}
                    <DataTable
                        columns={columns}
                        data={displayProducts}
                        isLoading={isLoading}
                        isFetching={isLoading}
                        page={page}
                        perPage={perPage}
                        onPageChange={handlePageChange}
                        onPerPageChange={handlePerPageChange}
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        onSortChange={handleSortChange}
                        meta={{
                            current_page: page,
                            last_page: totalPages,
                            per_page: perPage,
                            total: totalItems,
                        }}
                        entityName="produk"
                        emptyMessage="Tidak ada produk ditemukan."
                        virtualize={false}
                    />
                </div>
            </Scrollable>
        </BaseDialog>
    );
}
