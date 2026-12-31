"use client";

import { useState, useRef, useEffect, useCallback, useMemo, forwardRef } from "react";
import { IconBarcode, IconSearch, IconLoader2 } from "@tabler/icons-react";
import { lookupProductByBarcode } from "@/features/purchase/api/purchase-api";
import type { Product } from "@/features/master/products/types";
import { useQuery } from "@tanstack/react-query";
import { productLocalRepository } from "@/features/checkout/services/product-local-repository";
import {
    formatShortBatchNumber,
    getBatchExpiredDate,
    getBatchExpiryMeta,
    getBatchStock,
    getSortedFefoBatches,
} from "@/features/checkout/utils/batch-utils";
import { db } from "@/lib/db";
import { Scrollable } from "@/components/ui/scrollable";

interface BarcodeInputProps {
    onProductFound: (product: Product) => void;
    onError?: (message: string) => void;
    disabled?: boolean;
    placeholder?: string;
    products?: Product[];
    mode?: "purchase" | "sell";
    searchLabel?: string;
    onSearchSubmit?: (query: string) => void;
    onProductNotFound?: (query: string) => void;
    onInputChange?: (value: string) => void;
    refocusOnFound?: boolean;
    isRawMaterial?: boolean;
    isJasa?: boolean;
    hasBom?: boolean;
    id?: string;
    compact?: boolean;
    showScannerHint?: boolean;
    autoFocusOnMount?: boolean;
}

const EMPTY_PRODUCTS: Product[] = [];

function isExactBarcodeOrBatchMatch(product: Product, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (!q) return false;
    if (product.barcode?.toLowerCase() === q) return true;
    return Boolean(product.batches?.some((b) => b.batch_number?.toLowerCase() === q));
}

export const BarcodeInput = forwardRef<HTMLInputElement, BarcodeInputProps>(
    function BarcodeInput({
        onProductFound,
        onError,
        disabled = false,
        placeholder = "Scan barcode atau ketik nama produk...",
        products = EMPTY_PRODUCTS,
        mode = "purchase",
        searchLabel = "Cari",
        onSearchSubmit,
        onProductNotFound,
        onInputChange,
        refocusOnFound = true,
        isRawMaterial,
        isJasa,
        hasBom,
        id,
        compact = false,
        showScannerHint = true,
        autoFocusOnMount = true,
    }: BarcodeInputProps, ref) {
        const localRef = useRef<HTMLInputElement>(null);
        const inputRef = (ref || localRef) as React.MutableRefObject<HTMLInputElement | null>;
        const containerRef = useRef<HTMLDivElement>(null);
        const [value, setValue] = useState("");
        const [isSearching, setIsSearching] = useState(false);
        const [flashState, setFlashState] = useState<"success" | "error" | null>(null);

        // Autocomplete states
        const [showDropdown, setShowDropdown] = useState(false);
        const [focusedIndex, setFocusedIndex] = useState(-1);
        const [debouncedValue, setDebouncedValue] = useState("");
        const dropdownRef = useRef<HTMLDivElement>(null);
        const [localSuggestions, setLocalSuggestions] = useState<Product[]>([]);

        const hasExplicitProducts = Boolean(products && products.length > 0);

        // Scroll focused suggestion into view
        useEffect(() => {
            if (focusedIndex >= 0 && dropdownRef.current) {
                const selectedElement = dropdownRef.current.querySelector(`[data-index="${focusedIndex}"]`);
                if (selectedElement) {
                    selectedElement.scrollIntoView({ block: "nearest", behavior: "auto" });
                }
            }
        }, [focusedIndex]);

        // Debounce input value for search queries
        useEffect(() => {
            const timer = setTimeout(() => {
                setDebouncedValue(value);
            }, 300);
            return () => clearTimeout(timer);
        }, [value]);

        // Fetch suggestions from IndexedDB if in local mode
        useEffect(() => {
            let isCurrent = true;
            if (debouncedValue.trim().length >= 2 && !hasExplicitProducts) {
                productLocalRepository.searchSuggestionsLocal(debouncedValue, 8).then((res) => {
                    if (isCurrent) {
                        setLocalSuggestions(res);
                    }
                });
            } else {
                setLocalSuggestions((prev) => (prev.length === 0 ? prev : []));
            }
            return () => {
                isCurrent = false;
            };
        }, [debouncedValue, hasExplicitProducts]);

        // Show/hide dropdown based on input content
        useEffect(() => {
            if (value.trim().length >= 2) {
                setShowDropdown(true);
            } else {
                setShowDropdown(false);
                setFocusedIndex(-1);
            }
        }, [value]);

        // Close dropdown on click outside
        useEffect(() => {
            const handleClickOutside = (event: MouseEvent) => {
                if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                    setShowDropdown(false);
                }
            };
            document.addEventListener("mousedown", handleClickOutside);
            return () => document.removeEventListener("mousedown", handleClickOutside);
        }, []);

        const isLocalMode = products && products.length > 0;
        const effectiveIsJasa = isJasa !== undefined ? isJasa : (mode === "purchase" ? false : undefined);
        const isRawParam = isRawMaterial !== undefined ? (isRawMaterial ? 1 : 0) : undefined;
        const isJasaParam = effectiveIsJasa !== undefined ? (effectiveIsJasa ? 1 : 0) : undefined;
        const hasBomParam = hasBom !== undefined ? (hasBom ? 1 : 0) : undefined;

        // TanStack Query for searching products from API
        const { data: apiProducts, isLoading: isApiLoading } = useQuery({
            queryKey: ["products", "autocomplete", debouncedValue, isRawParam, isJasaParam, hasBomParam],
            queryFn: async () => {
                try {
                    const res = await lookupProductByBarcode(
                        debouncedValue,
                        {
                            ...(isRawParam !== undefined ? { is_raw_material: isRawParam } : {}),
                            ...(isJasaParam !== undefined ? { is_jasa: isJasaParam } : {}),
                            ...(hasBomParam !== undefined ? { has_bom: hasBomParam } : {}),
                        }
                    );
                    if (mode === "sell" && Array.isArray(res) && res.length > 0) {
                        void db.products.bulkPut(res).catch(() => {});
                    }
                    return res;
                } catch {
                    return [];
                }
            },
            enabled: !isLocalMode && localSuggestions.length === 0 && debouncedValue.trim().length >= 2,
            retry: false,
            staleTime: 30000,
        });

        // Compute suggestion list
        const suggestions = useMemo(() => {
            if (value.trim().length < 2) return [];
            if (isLocalMode) {
                const searchLower = value.toLowerCase().trim();
                const queryWords = searchLower.split(/\s+/);
                return products
                    .filter((p) => {
                        if (isRawMaterial !== undefined && Boolean(p.is_raw_material) !== isRawMaterial) {
                            return false;
                        }
                        if (effectiveIsJasa !== undefined && Boolean(p.is_jasa) !== effectiveIsJasa) {
                            return false;
                        }
                        if (hasBom !== undefined && (p as { has_bom?: boolean | number }).has_bom !== undefined && Boolean((p as { has_bom?: boolean | number }).has_bom) !== hasBom) {
                            return false;
                        }
                        const barcodeMatch = p.barcode?.toLowerCase().includes(searchLower) ?? false;
                        const batchMatch = p.batches?.some((b) => b.batch_number?.toLowerCase().includes(searchLower)) ?? false;
                        const nameWordsMatch = queryWords.every((word) => p.nama.toLowerCase().includes(word));
                        return barcodeMatch || batchMatch || nameWordsMatch;
                    })
                    .slice(0, 8);
            }
            if (localSuggestions.length > 0) {
                let filtered = localSuggestions;
                if (isRawMaterial !== undefined) {
                    filtered = filtered.filter((p) => Boolean(p.is_raw_material) === isRawMaterial);
                }
                if (effectiveIsJasa !== undefined) {
                    filtered = filtered.filter((p) => Boolean(p.is_jasa) === effectiveIsJasa);
                }
                if (hasBom !== undefined) {
                    filtered = filtered.filter((p) => {
                        const hb = (p as { has_bom?: boolean | number }).has_bom;
                        return hb === undefined || Boolean(hb) === hasBom;
                    });
                }
                return filtered;
            }
            return apiProducts || [];
        }, [value, isLocalMode, products, isRawMaterial, effectiveIsJasa, hasBom, localSuggestions, apiProducts]);

        // Auto-focus on mount
        useEffect(() => {
            if (autoFocusOnMount && !disabled) {
                setTimeout(() => inputRef.current?.focus(), 100);
            }
        }, [autoFocusOnMount, disabled, inputRef]);

        // Clear flash after animation
        useEffect(() => {
            if (flashState) {
                const timer = setTimeout(() => {
                    setFlashState(null);
                }, 600);
                return () => clearTimeout(timer);
            }
        }, [flashState]);

        const triggerFlash = (type: "success" | "error") => {
            setFlashState(type);
        };

        const refocusInput = useCallback(() => {
            setTimeout(() => inputRef.current?.focus(), 50);
        }, [inputRef]);

        const matchesFilters = useCallback(
            (p: Product): boolean => {
                if (isRawMaterial !== undefined && Boolean(p.is_raw_material) !== isRawMaterial) {
                    return false;
                }
                if (effectiveIsJasa !== undefined && Boolean(p.is_jasa) !== effectiveIsJasa) {
                    return false;
                }
                if (hasBom !== undefined) {
                    const hb = (p as { has_bom?: boolean | number }).has_bom;
                    if (hb !== undefined && Boolean(hb) !== hasBom) {
                        return false;
                    }
                }
                return true;
            },
            [isRawMaterial, effectiveIsJasa, hasBom]
        );

        const handleSelectProduct = (product: Product) => {
            setValue("");
            setShowDropdown(false);
            setFocusedIndex(-1);
            onProductFound(product);
            if (refocusOnFound) {
                refocusInput();
            }
        };

        const handleExactBarcodeOrSearchFallback = async (rawQuery: string) => {
            const query = rawQuery.trim();
            setShowDropdown(false);
            setFocusedIndex(-1);

            if (!query) {
                refocusInput();
                return;
            }

            setIsSearching(true);
            try {
                let found: Product | null | undefined = null;

                if (isLocalMode) {
                    found = products.find(
                        (p) => matchesFilters(p) && isExactBarcodeOrBatchMatch(p, query)
                    );
                } else {
                    const local = await productLocalRepository.lookupExactBarcodeLocal(query);
                    if (local && matchesFilters(local)) {
                        found = local;
                    }
                }

                if (!found && !isLocalMode) {
                    try {
                        const results = await lookupProductByBarcode(
                            query,
                            {
                                ...(isRawParam !== undefined ? { is_raw_material: isRawParam } : {}),
                                ...(isJasaParam !== undefined ? { is_jasa: isJasaParam } : {}),
                                ...(hasBomParam !== undefined ? { has_bom: hasBomParam } : {}),
                            }
                        );
                        if (results && results.length > 0) {
                            if (mode === "sell") {
                                void db.products.bulkPut(results).catch(() => {});
                            }
                            found = results.find(
                                (p) => matchesFilters(p) && isExactBarcodeOrBatchMatch(p, query)
                            );
                        }
                    } catch {
                        // API lookup failed — fall back to search dialog
                    }
                }

                if (found) {
                    setValue("");
                    onInputChange?.("");
                    triggerFlash("success");
                    onProductFound(found);
                    if (refocusOnFound) {
                        refocusInput();
                    }
                } else {
                    onSearchSubmit?.(query);
                }
            } finally {
                setIsSearching(false);
            }
        };

        const handleSubmit = async (overrideQuery?: string) => {
            const query = (overrideQuery ?? value).trim();

            setValue("");
            setShowDropdown(false);
            setFocusedIndex(-1);

            if (!query) {
                refocusInput();
                return;
            }

            setIsSearching(true);

            try {
                let found: Product | null | undefined = null;

                if (isLocalMode) {
                    const filteredProducts = products.filter(matchesFilters);

                    // 1. Try match by barcode
                    found = filteredProducts.find(
                        (p) => p.barcode?.toLowerCase() === query.toLowerCase(),
                    );

                    // 1b. Try match by batch number
                    if (!found) {
                        found = filteredProducts.find((p) =>
                            p.batches?.some((b) => b.batch_number?.toLowerCase() === query.toLowerCase())
                        );
                    }

                    // 2. Try match by name (precise)
                    if (!found) {
                        found = filteredProducts.find((p) =>
                            p.nama.toLowerCase().includes(query.toLowerCase()),
                        );
                    }

                    // 2b. Try match by split words (fuzzy)
                    if (!found) {
                        const queryWords = query.toLowerCase().trim().split(/\s+/);
                        found = filteredProducts.find((p) =>
                            queryWords.every((word) => p.nama.toLowerCase().includes(word))
                        );
                    }
                } else {
                    // Search directly from IndexedDB B-tree
                    found = await productLocalRepository.lookupBarcodeLocal(query);
                    if (found && !matchesFilters(found)) {
                        found = null;
                    }
                }

                // 3. Try API barcode lookup if still not found
                if (!found && !isLocalMode) {
                    try {
                        const results = await lookupProductByBarcode(
                            query,
                            {
                                ...(isRawParam !== undefined ? { is_raw_material: isRawParam } : {}),
                                ...(isJasaParam !== undefined ? { is_jasa: isJasaParam } : {}),
                                ...(hasBomParam !== undefined ? { has_bom: hasBomParam } : {}),
                            }
                        );
                        if (results && results.length > 0) {
                            found = results[0];
                            if (mode === "sell") {
                                void db.products.bulkPut(results).catch(() => {});
                            }
                        }
                    } catch {
                        // API lookup failed
                    }
                }

                if (found) {
                    triggerFlash("success");
                    onProductFound(found);
                } else {
                    triggerFlash("error");
                    onError?.(`Produk "${query}" tidak ditemukan!`);
                    onProductNotFound?.(query);
                }
            } catch {
                triggerFlash("error");
                onError?.("Terjadi kesalahan saat mencari produk.");
            } finally {
                setIsSearching(false);
                if (refocusOnFound) {
                    refocusInput();
                }
            }
        };

        const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (showDropdown && suggestions.length > 0) {
                if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setFocusedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
                    return;
                }
                if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setFocusedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
                    return;
                }
                if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDropdown(false);
                    setFocusedIndex(-1);
                    return;
                }
                if (e.key === "Enter") {
                    if (focusedIndex >= 0 && focusedIndex < suggestions.length) {
                        e.preventDefault();
                        handleSelectProduct(suggestions[focusedIndex]);
                        return;
                    }
                }
            }

            if (e.key === "Enter") {
                e.preventDefault();
                if (isSearching) return;
                const currentQuery = e.currentTarget.value;
                if (onSearchSubmit) {
                    void handleExactBarcodeOrSearchFallback(currentQuery);
                } else {
                    void handleSubmit(currentQuery);
                }
            }
        };

        const flashClasses =
            flashState === "success"
                ? "ring-2 ring-emerald-400 bg-emerald-50/50"
                : flashState === "error"
                    ? "ring-2 ring-rose-400 bg-rose-50/50 animate-shake"
                    : "";

        return (
            <div ref={containerRef} className="relative">
                <div>
                    <div
                        className={`
                            relative flex items-center gap-2 border border-slate-200 
                            bg-white transition-all duration-200
                            focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/20
                            ${compact ? "h-10 rounded-xl px-3 py-1.5" : "rounded-2xl px-4 py-3"}
                            ${disabled ? "opacity-50 cursor-not-allowed" : ""}
                            ${flashClasses}
                        `}
                    >
                        {isSearching ? (
                            <IconLoader2 size={compact ? 16 : 20} className="text-emerald-500 animate-spin shrink-0" />
                        ) : (
                            <IconBarcode size={compact ? 16 : 20} className="text-slate-400 shrink-0" />
                        )}

                        <input
                            id={id}
                            ref={inputRef}
                            type="text"
                            value={value}
                            onChange={(e) => {
                                setValue(e.target.value);
                                onInputChange?.(e.target.value);
                            }}
                            onKeyDown={handleKeyDown}
                            placeholder={placeholder}
                            disabled={disabled || isSearching}
                            autoComplete="off"
                            onFocus={() => {
                                if (value.trim().length >= 2) {
                                    setShowDropdown(true);
                                }
                            }}
                            className={`
                                flex-1 min-w-0 bg-transparent border-none outline-none text-slate-800
                                placeholder:text-slate-400 font-medium
                                disabled:cursor-not-allowed
                                ${compact ? "text-xs" : "text-sm"}
                            `}
                        />

                        <button
                            type="button"
                            onClick={() => {
                                if (onSearchSubmit) {
                                    onSearchSubmit(value.trim());
                                    setShowDropdown(false);
                                    setFocusedIndex(-1);
                                } else {
                                    handleSubmit();
                                }
                            }}
                            disabled={disabled || isSearching || (!onSearchSubmit && !value.trim())}
                            className={`
                                flex items-center gap-1 font-bold shrink-0
                                bg-emerald-50 text-emerald-600 hover:bg-emerald-100
                                disabled:opacity-40 disabled:cursor-not-allowed
                                transition-colors cursor-pointer
                                ${compact ? "px-2.5 py-1 rounded-lg text-[11px]" : "px-3 py-1.5 rounded-xl text-xs"}
                            `}
                        >
                            <IconSearch size={compact ? 13 : 14} />
                            <span>{searchLabel}</span>
                        </button>
                    </div>
                </div>

                {/* Suggestions Dropdown list */}
                {showDropdown && (
                    <div
                        ref={dropdownRef}
                        className="absolute z-[100] left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl outline-none overflow-hidden"
                    >
                        <Scrollable className="max-h-72">
                            {isApiLoading ? (
                                <div className="p-4 text-center text-xs text-slate-400 font-medium flex items-center justify-center gap-2">
                                    <IconLoader2 size={16} className="text-emerald-500 animate-spin" />
                                    <span>Mencari produk...</span>
                                </div>
                            ) : suggestions.length === 0 ? (
                                <div className="p-4 text-center space-y-2">
                                    <p className="text-xs text-slate-400 font-medium">
                                        Tidak ada produk yang cocok.
                                    </p>
                                    {onProductNotFound && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const query = value.trim();
                                                setShowDropdown(false);
                                                setFocusedIndex(-1);
                                                onProductNotFound?.(query);
                                            }}
                                            className="mt-1 w-full flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer border-none"
                                        >
                                            + Tambah Produk Baru
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
                                    {suggestions.map((p, index) => {
                                        const isFocused = index === focusedIndex;
                                        const sortedBatches = getSortedFefoBatches(p.batches);
                                        const primaryBatch = sortedBatches[0] ?? null;
                                        const expiryMeta = primaryBatch
                                            ? getBatchExpiryMeta(getBatchExpiredDate(primaryBatch))
                                            : null;

                                        return (
                                            <div
                                                key={p.uid}
                                                data-index={index}
                                                onClick={() => handleSelectProduct(p)}
                                                onMouseEnter={() => setFocusedIndex(index)}
                                                className={`
                                                    flex items-center justify-between pr-4 py-2.5 cursor-pointer transition-all duration-150 border-l-4
                                                    ${isFocused
                                                        ? "bg-emerald-100 dark:bg-emerald-900/60 border-l-emerald-500 pl-3"
                                                        : "hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-l-transparent pl-3"
                                                    }
                                                `}
                                            >
                                                <div className="flex flex-col gap-0.5 text-left min-w-0">
                                                    <span className={`text-xs font-semibold truncate ${isFocused ? "text-emerald-950 dark:text-emerald-50" : "text-slate-800 dark:text-slate-200"}`}>
                                                        {p.nama}
                                                    </span>
                                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium flex-wrap">
                                                        {p.barcode && (
                                                            <span className="font-mono flex items-center gap-0.5">
                                                                <IconBarcode size={11} className="opacity-70" />
                                                                {p.barcode}
                                                            </span>
                                                        )}
                                                        {p.merek && (
                                                            <span className="px-1 py-0.2 bg-slate-100 dark:bg-slate-800 rounded text-[9px]">
                                                                {p.merek}
                                                            </span>
                                                        )}
                                                        {p.category?.nama && (
                                                            <span className="text-slate-300">•</span>
                                                        )}
                                                        {p.category?.nama && (
                                                            <span>{p.category.nama}</span>
                                                        )}
                                                        {primaryBatch && (
                                                            <span
                                                                title={sortedBatches
                                                                    .map(
                                                                        (b, idx) =>
                                                                            `#${idx + 1} ${b.batch_number} (Stok: ${getBatchStock(b)}, ED: ${getBatchExpiredDate(b) || "-"})`
                                                                    )
                                                                    .join(" | ")}
                                                                className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-mono leading-none border ${
                                                                    expiryMeta?.status === "expired" || expiryMeta?.status === "danger"
                                                                        ? "bg-rose-50 text-rose-600 border-rose-200"
                                                                        : expiryMeta?.status === "warning"
                                                                            ? "bg-amber-50 text-amber-700 border-amber-200"
                                                                            : "bg-slate-100 text-slate-600 border-slate-200"
                                                                }`}
                                                            >
                                                                <span
                                                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                                                        expiryMeta?.status === "expired" || expiryMeta?.status === "danger"
                                                                            ? "bg-rose-500"
                                                                            : expiryMeta?.status === "warning"
                                                                                ? "bg-amber-500"
                                                                                : "bg-emerald-500"
                                                                    }`}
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
                                                <div className="text-right flex flex-col items-end gap-0.5 shrink-0 ml-2">
                                                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 font-mono">
                                                        {mode === "sell"
                                                            ? `Rp ${p.harga.toLocaleString("id-ID")}`
                                                            : p.harga_beli !== undefined && p.harga_beli !== null
                                                                ? `Rp ${p.harga_beli.toLocaleString("id-ID")}`
                                                                : `Rp ${p.harga.toLocaleString("id-ID")}`}
                                                    </span>
                                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${p.stok > 0 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400" : "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400"}`}>
                                                        Stok: {p.stok}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </Scrollable>
                    </div>
                )}

                {/* Auto-focus indicator */}
                {showScannerHint && (
                    <div className="flex items-center gap-1.5 mt-2 px-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-[10px] text-slate-400 font-medium">
                            Scanner aktif — otomatis fokus ke input
                        </span>
                    </div>
                )}
            </div>
        );
    }
);
