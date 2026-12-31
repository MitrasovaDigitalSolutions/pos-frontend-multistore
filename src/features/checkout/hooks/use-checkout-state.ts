"use client";

import { lookupBarcode } from "@/features/checkout/api/checkout-api";
import type { CartItem, HoldTransaction, Receipt } from "@/features/checkout/types";
import type { Product } from "@/features/master/products/types";
import type { Transaction } from "@/features/transactions/types";
import type { ReprintTarget } from "@/features/printer/types/receipt.types";
import {
    hasPrintableItems,
    loadLastReceiptCache,
    normalizeSaleToReceiptData,
    saveLastReceiptCache,
} from "@/features/printer/utils/receipt-normalizer";
import { printSaleReceipt } from "@/features/printer/utils/receipt-print-orchestrator";
import { apiGetData } from "@/shared/api/api-client";
import { useAppRouter } from "@/hooks/use-app-router";
import { useCheckoutStore } from "@/stores/checkout-store";
import { useSession } from "next-auth/react";
import { useSettingsStore } from "@/stores/settings-store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { productLocalRepository } from "@/features/checkout/services/product-local-repository";
import { calculateItemSubtotal } from "@/features/checkout/utils/cart-utils";
import {
    getBatchExpiredDate,
    getBatchExpiryMeta,
    getPrimaryFefoBatch,
} from "@/features/checkout/utils/batch-utils";
import { formatDate } from "@/lib/date-utils";

import { useActiveStoreStore } from "@/stores/active-store-store";
import { useAppPreset } from "@/features/license/hooks/use-app-preset";
import { usePharmacyCheckoutStore } from "@/features/pharmacy/hooks/use-pharmacy-checkout-store";

export interface UseCheckoutStateOptions {
    validateCanPay?: () => boolean;
}

export function useCheckoutState(options?: UseCheckoutStateOptions) {
    const router = useAppRouter();
    const { data: session, update } = useSession();
    const user = session?.user;
    const activeStoreUid = useActiveStoreStore((state) => state.activeStoreUid);

    const isOnline = useNetworkStatus();
    const products = useMemo<Product[]>(() => [], []);
    const refetchProducts = useCallback(() => { }, []);

    // Connect to local checkout Zustand store
    const storeCart = useCheckoutStore((state) => state.cart);
    const storeHoldList = useCheckoutStore((state) => state.holdList);
    const storeSelectedMember = useCheckoutStore((state) => state.selectedMember);
    const addItem = useCheckoutStore((state) => state.addItem);
    const updateItemQty = useCheckoutStore((state) => state.updateItemQty);
    const updateItemPrice = useCheckoutStore((state) => state.updateItemPrice);
    const syncCartProducts = useCheckoutStore((state) => state.syncCartProducts);
    const removeItem = useCheckoutStore((state) => state.removeItem);
    const clearCart = useCheckoutStore((state) => state.clearCart);
    const addHoldTransaction = useCheckoutStore((state) => state.addHoldTransaction);
    const removeHoldTransaction = useCheckoutStore((state) => state.removeHoldTransaction);
    const clearHoldList = useCheckoutStore((state) => state.clearHoldList);
    const setSelectedMember = useCheckoutStore((state) => state.setSelectedMember);
    const discountType = useCheckoutStore((state) => state.discountType);
    const discountValue = useCheckoutStore((state) => state.discountValue);
    const setDiscountType = useCheckoutStore((state) => state.setDiscountType);
    const setDiscountValue = useCheckoutStore((state) => state.setDiscountValue);
    const namaTransaksiStore = useCheckoutStore((state) => state.namaTransaksi);
    const setNamaTransaksi = useCheckoutStore((state) => state.setNamaTransaksi);

    const { isPharmacy } = useAppPreset();
    const rawCompoundedItems = usePharmacyCheckoutStore((state) => state.compoundedItems);
    const setCompoundedItems = usePharmacyCheckoutStore((state) => state.setCompoundedItems);
    const clearPharmacyCheckout = usePharmacyCheckoutStore((state) => state.clearPharmacyCheckout);

    const reloadLocalProducts = useCallback(async () => {
        const currentCart = useCheckoutStore.getState().cart;
        if (currentCart.length === 0) return;

        try {
            const uids = currentCart.map((item) => item.product_uid);
            const localProds = await db.products.bulkGet(uids);
            const map = new Map<string, Product>();
            localProds.forEach((p) => {
                if (p) map.set(p.uid, p);
            });
            if (map.size > 0) {
                syncCartProducts(map);
            }
        } catch (err) {
            console.warn("Gagal menyegarkan data produk keranjang dari DB lokal:", err);
        }
    }, [syncCartProducts]);

    // Refresh cart items' stock & batches whenever catalog sync finishes
    useEffect(() => {
        void reloadLocalProducts();

        const handleCatalogSynced = () => {
            void reloadLocalProducts();
        };

        if (typeof window !== "undefined") {
            window.addEventListener("pos_catalog_synced", handleCatalogSynced);
        }
        return () => {
            if (typeof window !== "undefined") {
                window.removeEventListener("pos_catalog_synced", handleCatalogSynced);
            }
        };
    }, [reloadLocalProducts]);

    // Reset draft cart when switching stores
    const prevStoreRef = useRef(activeStoreUid);
    useEffect(() => {
        if (prevStoreRef.current && prevStoreRef.current !== activeStoreUid) {
            clearCart();
            clearPharmacyCheckout();
            setSelectedMember(null);
            setNamaTransaksi("");
        }
        prevStoreRef.current = activeStoreUid;
    }, [activeStoreUid, clearCart, setSelectedMember, setNamaTransaksi, clearPharmacyCheckout]);

    // Hydration check to prevent Next.js hydration mismatches
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
        setTimeout(() => barcodeInputRef.current?.focus(), 100);
    }, []);

    const cart = useMemo(() => (mounted ? storeCart : []), [mounted, storeCart]);
    const compoundedItems = useMemo(
        () => (mounted ? rawCompoundedItems : []),
        [mounted, rawCompoundedItems]
    );
    const holdList = useMemo(() => (mounted ? storeHoldList : []), [mounted, storeHoldList]);
    const selectedMember = useMemo(() => (mounted ? storeSelectedMember : null), [mounted, storeSelectedMember]);
    const namaTransaksi = useMemo(() => (mounted ? namaTransaksiStore : ""), [mounted, namaTransaksiStore]);

    // Recalled transaction reference ID (purely for local UI representation)
    const [activeRecallId, setActiveRecallId] = useState<string | null>(null);

    // UI state
    const [barcodeInput, setBarcodeInput] = useState("");
    const [isPayModalOpen, setIsPayModalOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [isHoldListOpen, setIsHoldListOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);

    // Receipt data (after successful payment)
    const [receipt, setReceipt] = useState<Receipt | null>(null);
    const [lastTransactionId, setLastTransactionId] = useState<string | null>(null);

    useEffect(() => {
        const stored = localStorage.getItem("lastTransactionId");
        if (stored) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLastTransactionId(stored);
        }
    }, []);

    const [trxTime, setTrxTime] = useState("");
    const barcodeInputRef = useRef<HTMLInputElement>(null);

    // ─── Calculations ─────────────────────────────────────────────────────────
    const compoundedTotal = useMemo(
        () => (isPharmacy ? compoundedItems.reduce((acc, i) => acc + i.total_harga, 0) : 0),
        [isPharmacy, compoundedItems]
    );
    const subtotal = useMemo(
        () => cart.reduce((acc, i) => acc + calculateItemSubtotal(i), 0) + compoundedTotal,
        [cart, compoundedTotal]
    );
    const getTaxRate = useSettingsStore((state) => state.getTaxRate);
    const taxRate = getTaxRate() / 100;
    const discountAmount = useMemo(() => {
        const safeValue = Math.max(0, discountValue);
        if (discountType === "percent") {
            return Math.max(0, Math.min(subtotal, Math.floor((safeValue / 100) * subtotal)));
        }
        return Math.max(0, Math.min(subtotal, safeValue));
    }, [discountType, discountValue, subtotal]);
    const ppn = Math.floor((subtotal - discountAmount) * taxRate);
    const grandTotal = Math.max(0, subtotal - discountAmount + ppn);

    // ─── Handlers ─────────────────────────────────────────────────────────────

    const handleHold = useCallback(() => {
        if (cart.length === 0 && compoundedItems.length === 0) return;
        try {
            setIsProcessing(true);
            const holdId = activeRecallId || Date.now().toString();
            const defaultName = `TRX #${String(holdId).slice(-8)}`;

            const newHold: HoldTransaction = {
                uid: holdId,
                nama_transaksi: namaTransaksi || defaultName,
                items_count: cart.reduce((acc, item) => acc + item.qty, 0) + compoundedItems.length,
                subtotal,
                discountType,
                discountValue,
                created_at: new Date().toISOString(),
                items: cart,
                compoundedItems: compoundedItems.length > 0 ? [...compoundedItems] : undefined,
                member: selectedMember,
            };

            addHoldTransaction(newHold);
            toast.info("Transaksi di-hold.");
            clearCart();
            clearPharmacyCheckout();
            setActiveRecallId(null);
            setNamaTransaksi("");
        } catch {
            toast.error("Gagal hold transaksi.");
        } finally {
            setIsProcessing(false);
        }
    }, [cart, compoundedItems, subtotal, discountType, discountValue, addHoldTransaction, clearCart, clearPharmacyCheckout, activeRecallId, selectedMember, namaTransaksi, setNamaTransaksi]);

    const openHoldList = useCallback(() => {
        setIsHoldListOpen(true);
    }, []);

    const [isVoidConfirmOpen, setIsVoidConfirmOpen] = useState(false);

    const handleVoidDraft = useCallback(() => {
        const hasItems = cart.length > 0 || (isPharmacy && compoundedItems.length > 0);
        if (!hasItems) return;
        setIsVoidConfirmOpen(true);
    }, [cart.length, isPharmacy, compoundedItems.length]);

    const handleConfirmVoid = useCallback(() => {
        clearCart();
        if (isPharmacy) {
            clearPharmacyCheckout();
        }
        setActiveRecallId(null);
        setNamaTransaksi("");
        setIsVoidConfirmOpen(false);
        toast.error("Transaksi dibatalkan.");
    }, [clearCart, isPharmacy, clearPharmacyCheckout, setNamaTransaksi]);

    const handleAddProduct = async (product: Product) => {
        if (product.status !== "active") {
            toast.error("Produk ini tidak aktif.");
            return;
        }
        if (product.is_raw_material) {
            toast.error("Bahan mentah tidak dapat dijual.");
            return;
        }
        if (!product.is_jasa && product.stok <= 0) {
            toast.error(`Stok ${product.nama} habis!`);
            return;
        }

        const existing = cart.find((i) => i.product_uid === product.uid);
        if (!product.is_jasa && existing && existing.qty >= product.stok) {
            toast.error(`Stok ${product.nama} tidak mencukupi!`);
            return;
        }

        try {
            setIsProcessing(true);
            const storeProduct = product.product_stores?.[0];
            const rawHGrosir = product.harga_grosir ?? storeProduct?.harga_grosir ?? null;
            const rawMinQty = product.min_qty_grosir ?? storeProduct?.min_qty_grosir ?? null;
            const hGrosir = rawHGrosir !== null && rawHGrosir !== undefined ? Number(rawHGrosir) : null;
            const minQty = rawMinQty !== null && rawMinQty !== undefined ? Number(rawMinQty) : null;
            const isGrosir = (product.is_grosir ?? storeProduct?.is_grosir) === true;

            addItem({
                product_uid: product.uid,
                name: product.nama,
                price: product.harga,
                harga_grosir: hGrosir,
                min_qty_grosir: minQty,
                is_grosir: isGrosir,
                qty: 1,
                stock: product.stok,
                barcode: product.barcode || null,
                is_jasa: !!product.is_jasa,
                batches: product.batches,
            });
            toast.success(`${product.nama} ditambahkan.`);

            // FEFO Batch expiry notification if the primary batch is near expiry or expired
            if (product.batches && product.batches.length > 0) {
                const primaryBatch = getPrimaryFefoBatch(product.batches);
                if (primaryBatch) {
                    const expDate = getBatchExpiredDate(primaryBatch);
                    const expiryMeta = getBatchExpiryMeta(expDate);
                    if (expiryMeta.status === "expired") {
                        toast.warning(
                            `Perhatian FEFO: Batch #${primaryBatch.batch_number} (${product.nama}) telah kedaluarsa (${expiryMeta.formattedDate})!`
                        );
                    } else if (expiryMeta.status === "danger") {
                        toast.warning(
                            `Info FEFO: Batch #${primaryBatch.batch_number} (${product.nama}) akan kedaluarsa dalam ${expiryMeta.diffDays} hari (${expiryMeta.formattedDate}).`
                        );
                    }
                }
            }

            setTimeout(() => barcodeInputRef.current?.focus(), 50);
        } catch {
            toast.error("Gagal menambahkan item.");
        } finally {
            setIsProcessing(false);
        }
    };

    const handleUpdateQty = async (item: CartItem, newQty: number) => {
        if (newQty <= 0) {
            handleRemoveItem(item);
            return;
        }
        if (!item.is_jasa && newQty > item.stock) {
            toast.error(`Stok ${item.name} tidak mencukupi! Maksimal: ${item.stock}`);
            updateItemQty(item.product_uid, item.stock);
            return;
        }
        updateItemQty(item.product_uid, newQty);
    };

    const handleUpdatePrice = async (item: CartItem, newPrice: number) => {
        if (newPrice < 0) return;
        if (!item.is_jasa) return;
        updateItemPrice(item.product_uid, newPrice);
    };

    const handleRemoveItem = async (item: CartItem) => {
        removeItem(item.product_uid);
        toast.error(`${item.name} dihapus.`);
    };

    const handleBarcodeSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const query = barcodeInput.trim();
        setBarcodeInput("");
        if (!query) return;

        // 1. Search IndexedDB via productLocalRepository (Fast Index Scan)
        let found = await productLocalRepository.lookupBarcodeLocal(query);

        // 2. Fallback to online API lookup if not found in local IndexedDB and online
        if (!found && isOnline) {
            try {
                const prod = await lookupBarcode(query, { is_raw_material: 0 });
                if (prod && !prod.is_raw_material) {
                    found = prod;
                    // Cache latest product & batches into local IndexedDB for offline readiness
                    void db.products.put(prod).catch(() => {});
                }
            } catch {
                // Ignore API lookup error
            }
        }

        if (found) {
            await handleAddProduct(found);
        } else if (!isOnline) {
            toast.error(`Produk "${query}" tidak ditemukan di database offline!`);
        } else {
            toast.error(`Produk "${query}" tidak ditemukan!`);
        }
    };

    const handleRecall = useCallback((holdTrxId: string) => {
        try {
            setIsProcessing(true);
            const held = storeHoldList.find((h) => h.uid === holdTrxId);
            if (!held) {
                toast.error("Transaksi hold tidak ditemukan.");
                return;
            }

            // Auto-hold active cart or compounded items if not empty
            const activeCart = useCheckoutStore.getState().cart;
            const activeCompounded = usePharmacyCheckoutStore.getState().compoundedItems;
            if (activeCart.length > 0 || activeCompounded.length > 0) {
                const currentHoldId = activeRecallId || Date.now().toString();
                const defaultName = `TRX #${String(currentHoldId).slice(-8)}`;
                const activeCompoundedTotal = activeCompounded.reduce(
                    (acc, item) => acc + Number(item.total_harga || 0),
                    0
                );
                const autoHoldItem: HoldTransaction = {
                    uid: currentHoldId,
                    nama_transaksi: namaTransaksi || defaultName,
                    items_count:
                        activeCart.reduce((acc, item) => acc + item.qty, 0) +
                        activeCompounded.length,
                    subtotal:
                        activeCart.reduce((acc, i) => acc + calculateItemSubtotal(i), 0) +
                        activeCompoundedTotal,
                    discountType: useCheckoutStore.getState().discountType,
                    discountValue: useCheckoutStore.getState().discountValue,
                    created_at: new Date().toISOString(),
                    items: activeCart,
                    compoundedItems:
                        activeCompounded.length > 0 ? [...activeCompounded] : undefined,
                    member: useCheckoutStore.getState().selectedMember,
                };
                addHoldTransaction(autoHoldItem);
                toast.info("Transaksi sebelumnya otomatis di-hold.");
            }

            // Load items into cart
            useCheckoutStore.getState().setCart(held.items);
            setCompoundedItems(held.compoundedItems ? [...held.compoundedItems] : []);
            useCheckoutStore.getState().setSelectedMember(held.member || null);
            useCheckoutStore.getState().setDiscountType(held.discountType || "nominal");
            useCheckoutStore.getState().setDiscountValue(held.discountValue || 0);
            useCheckoutStore.getState().setNamaTransaksi(held.nama_transaksi || "");
            setActiveRecallId(held.uid);
            // Remove from holdList
            removeHoldTransaction(holdTrxId);
            setIsHoldListOpen(false);
            toast.success("Transaksi di-recall.");
            void reloadLocalProducts();
        } catch {
            toast.error("Gagal recall transaksi.");
        } finally {
            setIsProcessing(false);
        }
    }, [storeHoldList, removeHoldTransaction, activeRecallId, addHoldTransaction, namaTransaksi, reloadLocalProducts, setCompoundedItems]);

    const printOfflineReceiptByUid = useCallback(
        async (uid: string, onMissingPrinter: () => void) => {
            try {
                const clientUid = uid.startsWith("OFFLINE-") ? uid.replace("OFFLINE-", "") : uid;
                const record = await db.offlineTransactions.get(clientUid);
                if (!record || !record.receiptData) {
                    toast.error("Data transaksi offline tidak ditemukan.");
                    return;
                }

                const normalized = normalizeSaleToReceiptData(record.receiptData, {
                    cashierName: user?.name || "Kasir Offline",
                    createdAt: record.timestamp || new Date().toISOString(),
                });
                await printSaleReceipt(normalized, {
                    onMissingPrinter,
                    loadingMessage: "Mencetak struk offline...",
                });
            } catch (err) {
                console.error("Gagal mencetak struk offline:", err);
                toast.error("Gagal memuat transaksi offline untuk dicetak.");
            }
        },
        [user]
    );

    const handleNewTransaction = () => {
        clearCart();
        if (isPharmacy) {
            clearPharmacyCheckout();
        }
        setActiveRecallId(null);
        setNamaTransaksi("");
        setReceipt(null);
        setIsReceiptOpen(false);
        setTimeout(() => barcodeInputRef.current?.focus(), 100);
    };

    const handlePaymentSuccess = (receiptData: Receipt) => {
        const enrichedItems = (receiptData.items || []).map((item) => {
            const cartMatch = cart.find((c) => c.product_uid === item.uid || c.name === item.nama_produk);
            return {
                ...item,
                harga_grosir: item.harga_grosir ?? cartMatch?.harga_grosir ?? null,
                min_qty_grosir: item.min_qty_grosir ?? cartMatch?.min_qty_grosir ?? null,
            };
        });
        const enrichedReceipt = { ...receiptData, items: enrichedItems };
        setReceipt(enrichedReceipt);
        setIsReceiptOpen(true);
        refetchProducts();
        clearCart();
        setActiveRecallId(null);
        if (receiptData?.uid) {
            localStorage.setItem("lastTransactionId", String(receiptData.uid));
            setLastTransactionId(String(receiptData.uid));
        }
    };

    const handleClearHoldList = useCallback(() => {
        clearHoldList();
        toast.error("Semua transaksi hold telah dihapus.");
    }, [clearHoldList]);

    const handleReprint = useCallback(
        async (target?: ReprintTarget) => {
            const onMissingPrinter = () => setIsSettingsOpen(true);

            // 1. Pre-normalized receipt data
            if (typeof target === "object" && target !== null && "sale" in target && "setting" in target) {
                await printSaleReceipt(target, { onMissingPrinter });
                return;
            }

            // 2. Full Transaction / Receipt object passed directly from ReceiptDialog or PastTransactionsDialog
            if (typeof target === "object" && target !== null) {
                if (hasPrintableItems(target)) {
                    const normalized = normalizeSaleToReceiptData(target, {
                        cashierName: user?.name || "Kasir",
                    });
                    await printSaleReceipt(normalized, { onMissingPrinter });
                    return;
                }

                if (target.uid) {
                    if (String(target.uid).startsWith("OFFLINE-")) {
                        await printOfflineReceiptByUid(String(target.uid), onMissingPrinter);
                        return;
                    }
                    try {
                        const fullTx = await apiGetData<Transaction>(`/v1/transactions/${target.uid}`);
                        const normalized = normalizeSaleToReceiptData(fullTx, {
                            cashierName: user?.name || "Kasir",
                        });
                        await printSaleReceipt(normalized, { onMissingPrinter });
                    } catch (err) {
                        console.error("Gagal memuat detail transaksi untuk reprint:", err);
                        toast.error("Gagal memuat detail transaksi untuk dicetak.");
                    }
                    return;
                }
            }

            // 3. String UID or undefined (F4 / "Cetak Terakhir" / offline UID)
            const targetId =
                typeof target === "string" && target.trim().length > 0
                    ? target
                    : lastTransactionId;

            if (!targetId) {
                const cached = loadLastReceiptCache();
                if (cached && hasPrintableItems(cached.sale)) {
                    await printSaleReceipt(cached, { onMissingPrinter });
                    return;
                }
                toast.error("Tidak ada transaksi yang dapat dicetak ulang.");
                return;
            }

            if (String(targetId).startsWith("OFFLINE-")) {
                await printOfflineReceiptByUid(String(targetId), onMissingPrinter);
                return;
            }

            if (receipt && String(receipt.uid) === String(targetId) && hasPrintableItems(receipt)) {
                const normalized = normalizeSaleToReceiptData(receipt, {
                    cashierName: user?.name || "Kasir",
                });
                await printSaleReceipt(normalized, { onMissingPrinter });
                return;
            }

            const cached = loadLastReceiptCache();
            if (
                cached &&
                String(cached.sale.uid) === String(targetId) &&
                hasPrintableItems(cached.sale)
            ) {
                await printSaleReceipt(cached, { onMissingPrinter });
                return;
            }

            // Safety fallback for older transactions not in memory/cache:
            // fetch standard REST detail via apiClient (carries X-Store-UID), then print 100% FE.
            try {
                const fullTx = await apiGetData<Transaction>(`/v1/transactions/${targetId}`);
                const normalized = normalizeSaleToReceiptData(fullTx, {
                    cashierName: user?.name || "Kasir",
                });
                saveLastReceiptCache(normalized);
                await printSaleReceipt(normalized, { onMissingPrinter });
            } catch (err) {
                console.error("Gagal memuat detail transaksi untuk reprint:", err);
                toast.error("Gagal memuat detail transaksi untuk dicetak.");
            }
        },
        [lastTransactionId, printOfflineReceiptByUid, receipt, user]
    );

    const optionsRef = useRef(options);
    useEffect(() => {
        optionsRef.current = options;
    }, [options]);

    // ─── Clock & Keyboard Shortcuts ───────────────────────────────────────────
    useEffect(() => {
        const updateTime = () => {
            const now = new Date();
            setTrxTime(formatDate(now, "dd MMM yyyy, HH:mm"));
        };
        updateTime();
        const timer = setInterval(updateTime, 60000);

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "F1") {
                e.preventDefault();
                const hasItemsToPay = cart.length > 0 || (isPharmacy && compoundedItems.length > 0);
                if (hasItemsToPay) {
                    if (optionsRef.current?.validateCanPay && !optionsRef.current.validateCanPay()) return;
                    setIsPayModalOpen(true);
                }
            } else if (e.key === "F4") {
                e.preventDefault();
                handleReprint();
            } else if (e.key === "F5") {
                e.preventDefault();
                const hasItemsToHold = cart.length > 0 || (isPharmacy && compoundedItems.length > 0);
                if (hasItemsToHold) handleHold();
            } else if (e.key === "F6") {
                e.preventDefault();
                openHoldList();
            } else if (e.key === "F10") {
                e.preventDefault();
                handleVoidDraft();
            } else if (e.key === "Escape") {
                setIsPayModalOpen(false);
                setIsReceiptOpen(false);
                setIsHoldListOpen(false);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            clearInterval(timer);
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [cart, handleHold, openHoldList, handleVoidDraft, handleReprint, options, compoundedItems.length, isPharmacy]);

    const hasAccessAdmin = !!(
        user?.roles?.includes("admin") ||
        user?.roles?.includes("manajer_toko") ||
        user?.roles?.includes("supervisor")
    );

    return {
        router,
        session,
        update,
        user,
        products,
        refetchProducts,
        reloadLocalProducts,
        transactionId: activeRecallId,
        cart,
        holdList,
        selectedMember,
        setSelectedMember,
        barcodeInput,
        setBarcodeInput,
        isPayModalOpen,
        setIsPayModalOpen,
        isReceiptOpen,
        setIsReceiptOpen,
        isHoldListOpen,
        setIsHoldListOpen,
        isSettingsOpen,
        setIsSettingsOpen,
        namaTransaksi,
        setNamaTransaksi,
        isProcessing,
        receipt,
        setReceipt,
        trxTime,
        barcodeInputRef,
        subtotal,
        ppn,
        discountType,
        discountValue,
        discountAmount,
        setDiscountType,
        setDiscountValue,
        grandTotal,
        hasAccessAdmin,
        isVoidConfirmOpen,
        setIsVoidConfirmOpen,
        handleConfirmVoid,
        handleHold,
        openHoldList,
        handleVoidDraft,
        handleAddProduct,
        handleUpdateQty,
        handleUpdatePrice,
        handleRemoveItem,
        handleBarcodeSubmit,
        handleRecall,
        handleNewTransaction,
        handlePaymentSuccess,
        handleClearHoldList,
        handleReprint,
        lastTransactionId,
        isPharmacy,
        compoundedItems,
    };
}
