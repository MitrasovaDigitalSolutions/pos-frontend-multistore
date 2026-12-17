"use client";

import { useState, useMemo } from "react";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { lookupProductByBarcode } from "@/features/purchase/api/purchase-api";
import type { Product } from "@/features/master/products/types";
import { useDebounce } from "@/hooks/use-debounce";
import { useQuery } from "@tanstack/react-query";
import { IconCheck, IconLoader2, IconPackage, IconSearch } from "@tabler/icons-react";
import { resolveProductSellPrice } from "../../utils/production-calculator";

interface ProductionSeriesDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    existingOutputUids: string[];
    onConfirmAdd: (products: Product[]) => void;
}

export function ProductionSeriesDialog({
    open,
    onOpenChange,
    existingOutputUids,
    onConfirmAdd,
}: ProductionSeriesDialogProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedMap, setSelectedMap] = useState<Record<string, Product>>({});
    const debouncedQuery = useDebounce(searchQuery.trim(), 300);

    const { data: results = [], isLoading } = useQuery<Product[]>({
        queryKey: ["products", "production-series-search", debouncedQuery],
        queryFn: async () => {
            if (debouncedQuery.length < 2) return [];
            return lookupProductByBarcode(debouncedQuery, {
                is_raw_material: 0,
                is_jasa: 0,
            });
        },
        enabled: open && debouncedQuery.length >= 2,
    });

    const selectableProducts = useMemo(
        () => results.filter((p) => !p.is_raw_material && !p.is_jasa),
        [results],
    );

    const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);

    const handleToggleProduct = (product: Product) => {
        if (existingOutputUids.includes(product.uid)) return;
        setSelectedMap((prev) => {
            const next = { ...prev };
            if (next[product.uid]) {
                delete next[product.uid];
            } else {
                next[product.uid] = product;
            }
            return next;
        });
    };

    const handleSelectAllResults = () => {
        const next: Record<string, Product> = { ...selectedMap };
        for (const p of selectableProducts) {
            if (!existingOutputUids.includes(p.uid)) {
                next[p.uid] = p;
            }
        }
        setSelectedMap(next);
    };

    const handleConfirm = () => {
        if (selectedList.length === 0) return;
        onConfirmAdd(selectedList);
        setSelectedMap({});
        setSearchQuery("");
        onOpenChange(false);
    };

    const handleClose = (nextOpen: boolean) => {
        if (!nextOpen) {
            setSelectedMap({});
        }
        onOpenChange(nextOpen);
    };

    return (
        <BaseDialog
            open={open}
            onOpenChange={handleClose}
            title={
                <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/70">
                        <IconPackage size={16} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-slate-900">
                            Tambah Barang Jadi per Seri / Ukuran
                        </h4>
                        <p className="text-[11px] text-slate-400 font-normal">
                            Cari nama model (mis. &ldquo;Kaos Combed 24s Maroon&rdquo;) lalu centang beberapa ukuran sekaligus.
                        </p>
                    </div>
                </div>
            }
            className="sm:max-w-lg"
        >
            <div className="space-y-3">
                <div className="relative">
                    <IconSearch
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Ketik minimal 2 huruf nama seri atau warna..."
                        className="pl-9 h-10 rounded-xl text-xs"
                        autoFocus
                    />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                        {selectableProducts.length > 0
                            ? `${selectableProducts.length} produk ditemukan`
                            : "Hasil pencarian produk jadi (tanpa filter BOM)"}
                    </span>
                    {selectableProducts.length > 0 && (
                        <button
                            type="button"
                            onClick={handleSelectAllResults}
                            className="font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                            Pilih Semua
                        </button>
                    )}
                </div>

                <div className="border border-slate-200/80 rounded-xl max-h-72 overflow-y-auto divide-y divide-slate-100 bg-slate-50/30">
                    {debouncedQuery.length < 2 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                            Ketik nama seri produk untuk menampilkan daftar SKU ukuran.
                        </div>
                    ) : isLoading ? (
                        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                            <IconLoader2 size={15} className="animate-spin text-emerald-600" />
                            <span>Mencari SKU seri...</span>
                        </div>
                    ) : selectableProducts.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                            Tidak ada produk jadi cocok untuk &ldquo;{debouncedQuery}&rdquo;.
                        </div>
                    ) : (
                        selectableProducts.map((product) => {
                            const alreadyAdded = existingOutputUids.includes(product.uid);
                            const isChecked = alreadyAdded || Boolean(selectedMap[product.uid]);
                            const sellPrice = resolveProductSellPrice(product);

                            return (
                                <button
                                    key={product.uid}
                                    type="button"
                                    disabled={alreadyAdded}
                                    onClick={() => handleToggleProduct(product)}
                                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                                        alreadyAdded
                                            ? "bg-slate-100/80 opacity-60 cursor-not-allowed"
                                            : isChecked
                                                ? "bg-emerald-50/80 cursor-pointer"
                                                : "bg-white hover:bg-slate-50 cursor-pointer"
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span
                                            className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 ${
                                                isChecked
                                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                                    : "border-slate-300 bg-white"
                                            }`}
                                        >
                                            {isChecked && <IconCheck size={12} />}
                                        </span>
                                        <div className="min-w-0">
                                            <span className="text-xs font-semibold text-slate-900 block truncate">
                                                {product.nama}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-mono">
                                                {product.barcode || "-"} · Stok: {product.stok ?? 0}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {alreadyAdded && (
                                            <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                                                Sudah ada
                                            </Badge>
                                        )}
                                        <span className="text-xs font-mono font-bold text-slate-700">
                                            {formatRupiah(sellPrice)}
                                        </span>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500">
                        Dipilih: <strong className="text-emerald-700">{selectedList.length} SKU</strong>
                    </span>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleClose(false)}
                            className="flex-1 sm:flex-none h-9 rounded-xl text-xs font-bold"
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            disabled={selectedList.length === 0}
                            onClick={handleConfirm}
                            className="flex-1 sm:flex-none h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                            Tambahkan ({selectedList.length} SKU)
                        </Button>
                    </div>
                </div>
            </div>
        </BaseDialog>
    );
}
