"use client";

import { useCallback, useEffect, useRef } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";

import { todayStr, formatToISO } from "@/lib/date-utils";
import { PAYMENT_STATUS } from "@/constants/purchase";
import { formatRupiah } from "@/hooks/use-format-rupiah";

import {
    usePurchaseOrderDetail,
    useOutstandingPurchaseOrders,
} from "@/features/purchase/api/purchase-api";
import { receivingHeaderSchema, type ReceivingHeaderInput } from "@/features/purchase/schemas/receiving-schema";
import { getPurchaseItemsStore, type SavedHeaderData } from "@/stores/purchase-items-store";
import type { Receiving, PurchaseOrder, PurchaseOrderItem } from "@/features/purchase/types";
import { useAllSuppliers } from "@/features/master/suppliers/api/suppliers-api";
import { useSupplierSelectConfig } from "@/features/master/suppliers/hooks/use-supplier-select";
import { usePOSelectConfig } from "./use-po-select";

interface UseReceivingHeaderFormProps {
    currentId: string;
    currentReceiving?: Receiving;
    isCurrentNew: boolean;
}

export function useReceivingHeaderForm({
    currentId,
    currentReceiving,
    isCurrentNew,
}: UseReceivingHeaderFormProps) {
    const searchParams = useSearchParams();
    const urlPoUid = searchParams?.get("po_uid") || null;
    const initializedPoUidRef = useRef<string | null>(null);

    const headerForm = useForm<ReceivingHeaderInput>({
        resolver: zodResolver(receivingHeaderSchema) as unknown as Resolver<ReceivingHeaderInput>,
        defaultValues: {
            purchase_order_uid: urlPoUid || null,
            supplier_uid: null,
            nomor_faktur: "",
            nilai_faktur: 0,
            tanggal_terima: todayStr(),
            status_pembayaran: PAYMENT_STATUS.PENDING,
            metode_transaksi: "cash",
            cash_account_uid: null,
            nominal_bayar: 0,
            catatan: "",
        },
    });

    const { reset: resetHeader, setValue: setHeaderValue, formState: { isDirty: isHeaderDirty } } = headerForm;

    const store = getPurchaseItemsStore(currentId, "receiving");
    const headerData = store((state) => state.headerData);
    const setHeaderData = store((state) => state.setHeaderData);

    const { data: suppliers = [], isLoading: suppliersLoading } = useAllSuppliers();
    const { data: outstandingPosData, isLoading: posLoading } = useOutstandingPurchaseOrders({
        per_page: 100,
    });

    const supplierSelectProps = useSupplierSelectConfig({
        targetUid: currentReceiving?.supplier_uid,
        targetSupplier: currentReceiving?.supplier_relationship,
    });

    const poSelectProps = usePOSelectConfig({
        targetUid: currentReceiving?.purchase_order_uid,
        targetPO: undefined,
    });

    const poUID = useWatch({ name: "purchase_order_uid", control: headerForm.control });
    const poId = currentReceiving?.purchase_order_uid || poUID || null;
    const { data: poData } = usePurchaseOrderDetail(poId);

    // Prepare dropdown options
    const supplierOptions = suppliers.map((s) => ({
        value: String(s.uid),
        label: s.nama,
    }));

    if (poData?.supplier_uid && poData.supplier) {
        const hasPoSupplier = supplierOptions.some(
            (opt) => opt.value === String(poData.supplier_uid)
        );
        if (!hasPoSupplier) {
            supplierOptions.push({
                value: String(poData.supplier_uid),
                label: poData.supplier.nama,
            });
        }
    }

    const poOptions = [
        { value: "", label: "-- Tanpa PO (Pembelian Langsung) --", description: "" },
        ...(outstandingPosData?.data || []).map((po: PurchaseOrder) => ({
            value: String(po.uid),
            label: `${po.nomor_po} - ${po.supplier?.nama || po.supplier_name || "Tanpa Supplier"}`,
            description: `Estimasi: ${formatRupiah(po.nilai_estimasi || 0)}`,
        })),
    ];

    const activePoUid = currentReceiving?.purchase_order_uid || poId;
    if (activePoUid) {
        const activePoUidStr = String(activePoUid);
        const hasActivePo = poOptions.some((opt) => opt.value === activePoUidStr);
        if (!hasActivePo) {
            if (poData && String(poData.uid) === activePoUidStr) {
                poOptions.push({
                    value: String(poData.uid),
                    label: `${poData.nomor_po} - ${poData.supplier?.nama || poData.supplier_name || "Tanpa Supplier"}`,
                    description: `Estimasi: ${formatRupiah(poData.nilai_estimasi || 0)}`,
                });
            } else {
                poOptions.push({
                    value: activePoUidStr,
                    label: `PO Terkait (ID: ${activePoUidStr.substring(0, 8)})`,
                    description: "",
                });
            }
        }
    }

    const hasInitializedRef = useRef(false);
    const prevHeaderDataRef = useRef<SavedHeaderData | null>(null);

    const resetHeaderToEmpty = useCallback(() => {
        resetHeader({
            purchase_order_uid: null,
            supplier_uid: null,
            nomor_faktur: "",
            nilai_faktur: 0,
            tanggal_terima: todayStr(),
            status_pembayaran: PAYMENT_STATUS.PENDING,
            metode_transaksi: "credit",
            cash_account_uid: null,
            nominal_bayar: 0,
            catatan: "",
        });
        hasInitializedRef.current = false;
    }, [resetHeader]);

    // Build PO sisa reference map for validation
    const poRemainingMap = useRef<Record<string, { sisa: number; nama: string }>>({});
    useEffect(() => {
        if (poData?.items) {
            const map: Record<string, { sisa: number; nama: string }> = {};
            poData.items.forEach((item: PurchaseOrderItem) => {
                map[String(item.product_uid)] = {
                    sisa: Math.max(0, Number(item.kuantitas ?? 0) - Number(item.kuantitas_diterima ?? 0)),
                    nama: item.product?.nama || "Produk",
                };
            });
            poRemainingMap.current = map;
        }
    }, [poData]);

    // ─── Header Form Sync Effects ─────────────────────────────────────────────
    
    // 1. Detect when headerData is cleared externally after active session initialization
    useEffect(() => {
        if (
            isCurrentNew &&
            prevHeaderDataRef.current !== null &&
            headerData === null &&
            hasInitializedRef.current
        ) {
            resetHeaderToEmpty();
        }
        prevHeaderDataRef.current = headerData;
    }, [isCurrentNew, headerData, resetHeaderToEmpty]);

    // 2. Save to Zustand store on any change to form values (only when new)
    const watchedHeaderValues = useWatch({ control: headerForm.control });
    useEffect(() => {
        if (isCurrentNew && isHeaderDirty) {
            hasInitializedRef.current = true;
            setHeaderData({
                purchase_order_uid: watchedHeaderValues.purchase_order_uid || null,
                supplier_uid: watchedHeaderValues.supplier_uid || null,
                nomor_faktur: watchedHeaderValues.nomor_faktur || null,
                nilai_faktur: watchedHeaderValues.nilai_faktur || null,
                tanggal_terima: watchedHeaderValues.tanggal_terima || null,
                status_pembayaran: watchedHeaderValues.status_pembayaran || undefined,
                metode_transaksi: watchedHeaderValues.metode_transaksi || undefined,
                cash_account_uid: watchedHeaderValues.cash_account_uid || null,
                nominal_bayar: watchedHeaderValues.nominal_bayar || null,
                catatan: watchedHeaderValues.catatan || null,
            });
        }
    }, [watchedHeaderValues, isCurrentNew, isHeaderDirty, setHeaderData]);

    // 3. Load initial defaults from Zustand store (if they exist) when creating a new Receiving
    useEffect(() => {
        if (
            isCurrentNew &&
            !urlPoUid &&
            headerData &&
            store.getState().headerData &&
            !hasInitializedRef.current
        ) {
            hasInitializedRef.current = true;
            resetHeader({
                purchase_order_uid: headerData.purchase_order_uid ? String(headerData.purchase_order_uid) : null,
                supplier_uid: headerData.supplier_uid ? String(headerData.supplier_uid) : null,
                nomor_faktur: headerData.nomor_faktur || "",
                nilai_faktur: headerData.nilai_faktur || 0,
                tanggal_terima: headerData.tanggal_terima || todayStr(),
                status_pembayaran: (headerData.status_pembayaran as ReceivingHeaderInput["status_pembayaran"]) || PAYMENT_STATUS.PENDING,
                metode_transaksi: (headerData.metode_transaksi as ReceivingHeaderInput["metode_transaksi"]) || "credit",
                cash_account_uid: headerData.cash_account_uid || null,
                nominal_bayar: headerData.nominal_bayar || 0,
                catatan: headerData.catatan || "",
            });
        }
    }, [isCurrentNew, urlPoUid, headerData, store, resetHeader]);

    // 4. Handle pre-fill from URL query param ?po_uid=...
    useEffect(() => {
        if (isCurrentNew && urlPoUid && initializedPoUidRef.current !== urlPoUid) {
            initializedPoUidRef.current = urlPoUid;
            setHeaderValue("purchase_order_uid", urlPoUid, { shouldDirty: true });
        }
    }, [isCurrentNew, urlPoUid, setHeaderValue]);

    // 5. Load initial values when editing existing Receiving
    useEffect(() => {
        if (!isCurrentNew && currentReceiving) {
            resetHeader({
                purchase_order_uid: currentReceiving.purchase_order_uid ? String(currentReceiving.purchase_order_uid) : null,
                supplier_uid: currentReceiving.supplier_uid ? String(currentReceiving.supplier_uid) : null,
                nomor_faktur: currentReceiving.nomor_faktur || "",
                nilai_faktur: currentReceiving.nilai_faktur || 0,
                tanggal_terima: currentReceiving.tanggal_terima ? formatToISO(currentReceiving.tanggal_terima) : todayStr(),
                status_pembayaran: currentReceiving.status_pembayaran || PAYMENT_STATUS.PENDING,
                metode_transaksi: (currentReceiving.metode_transaksi as ReceivingHeaderInput["metode_transaksi"]) || "credit",
                cash_account_uid: currentReceiving.cash_account_uid || null,
                nominal_bayar: currentReceiving.nominal_bayar || 0,
                catatan: currentReceiving.catatan || "",
            });
        }
    }, [isCurrentNew, currentReceiving, resetHeader]);

    // 6. Auto-select and lock supplier if PO is chosen
    const purchaseOrderId = useWatch({ name: "purchase_order_uid", control: headerForm.control });
    const currentSupplierId = useWatch({ name: "supplier_uid", control: headerForm.control });

    useEffect(() => {
        if (purchaseOrderId) {
            let targetSupplierId: string | null = null;
            if (poData && poData.uid === purchaseOrderId && poData.supplier_uid) {
                targetSupplierId = String(poData.supplier_uid);
            } else if (outstandingPosData?.data) {
                const selectedPo = outstandingPosData.data.find(
                    (po) => String(po.uid) === purchaseOrderId
                );
                if (selectedPo && selectedPo.supplier_uid) {
                    targetSupplierId = String(selectedPo.supplier_uid);
                }
            } else if (currentReceiving?.purchase_order_uid === purchaseOrderId && currentReceiving.supplier_uid) {
                targetSupplierId = String(currentReceiving.supplier_uid);
            }

            if (targetSupplierId && currentSupplierId !== targetSupplierId) {
                setHeaderValue("supplier_uid", targetSupplierId, { shouldDirty: false });
            }
        }
    }, [purchaseOrderId, currentSupplierId, outstandingPosData, poData, setHeaderValue, currentReceiving]);

    return {
        headerForm,
        suppliersLoading,
        supplierOptions,
        supplierSelectProps,
        posLoading,
        poOptions,
        poSelectProps,
        poId,
        poData,
        poRemainingMap,
        resetHeaderToEmpty,
    };
}
