"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { hasPermission, hasRole } from "@/constants/roles";
import { todayStr } from "@/lib/date-utils";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import type { Product } from "@/features/master/products/types";
import { useCashAccounts } from "@/features/cash/api/cash-api";
import { useExpenseCategories } from "@/features/expenses/api/expenses-api";
import { getErrorMessage } from "@/shared/errors/api-error";
import { PRODUCTION_DEFAULT_ALLOCATION_METHOD } from "../constants/production-constants";
import {
    useCreateProduction,
    useProductionDetail,
    useUpdateProduction,
} from "../api/production-api";
import {
    productionCreateSchema,
    type ProductionAdditionalCostInput,
    type ProductionCreateInput,
    type ProductionMaterialInput,
    type ProductionOutputInput,
} from "../schemas/production-schema";
import {
    buildSourceProductsMap,
    calculateProductionSummary,
    resolveProductAverageCost,
} from "../utils/production-calculator";
import { useSyncProductionStoreProducts } from "./use-sync-store-products";
import type { AdditionalCostCalculationType } from "../types";

interface UseProductionCreateProps {
    productionUid?: string;
    copyFromUid?: string | null;
}

export function useProductionCreate({ productionUid, copyFromUid }: UseProductionCreateProps = {}) {
    const router = useAppRouter();
    const { data: session, status: sessionStatus } = useSession();
    const userRoles = session?.user?.roles || [];
    const userPermissions = session?.user?.permissions || [];

    const hasManagePermission =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_production");

    const canManageBatchExpenses =
        hasRole(userRoles, "admin") ||
        hasPermission(userRoles, userPermissions, "manage_expenses") ||
        hasPermission(userRoles, userPermissions, "manage_cash_accounts");

    const isEdit = Boolean(productionUid);
    const activeSourceUid = productionUid || (!isEdit ? copyFromUid || undefined : undefined);
    const { data: detailRes, isLoading: isDetailLoading } = useProductionDetail(activeSourceUid, {
        enabled: hasManagePermission,
    });
    const sourceProduction = detailRes?.data;

    const createMutation = useCreateProduction();
    const updateMutation = useUpdateProduction();

    const { data: rawCashAccounts = [], isLoading: isLoadingCashAccounts } = useCashAccounts({
        enabled: canManageBatchExpenses,
    });
    const { data: rawExpenseCategories = [], isLoading: isLoadingExpenseCategories } =
        useExpenseCategories({
            enabled: canManageBatchExpenses,
        });

    const cashAccounts = useMemo(
        () => rawCashAccounts.filter((acc) => acc.tipe !== "register" && acc.is_active !== false),
        [rawCashAccounts],
    );

    const { nonRecurringCategories, recurringCategories } = useMemo(() => {
        const nonRec = rawExpenseCategories.filter((cat) => !cat.is_recurring);
        const rec = rawExpenseCategories.filter((cat) => Boolean(cat.is_recurring));
        return { nonRecurringCategories: nonRec, recurringCategories: rec };
    }, [rawExpenseCategories]);

    const sortedExpenseCategories = useMemo(
        () => [...nonRecurringCategories, ...recurringCategories],
        [nonRecurringCategories, recurringCategories],
    );

    const [scannedProductsMap, setScannedProductsMap] = useState<Record<string, Product>>({});
    const [manualHppOverrides, setManualHppOverrides] = useState<Record<string, boolean>>({});
    const [isSavingDraftForReceiving, setIsSavingDraftForReceiving] = useState(false);

    const [lastScannedMaterialUid, setLastScannedMaterialUid] = useState<string | null>(null);
    const [lastScannedOutputUid, setLastScannedOutputUid] = useState<string | null>(null);

    const todayDate = useMemo(() => todayStr(), []);

    const methods = useForm<ProductionCreateInput>({
        resolver: zodResolver(productionCreateSchema) as Resolver<ProductionCreateInput>,
        defaultValues: {
            tanggal_mulai: todayDate,
            tanggal_selesai: null,
            tanggal: todayDate,
            cash_account_uid: null,
            status: "draft",
            metode_alokasi: PRODUCTION_DEFAULT_ALLOCATION_METHOD,
            catatan: "",
            materials: [],
            additional_costs: [],
            outputs: [],
        },
    });

    const { control, handleSubmit, setValue, getValues, reset } = methods;

    const liveStoreProducts = useSyncProductionStoreProducts(sourceProduction, Boolean(activeSourceUid));

    // Derive combined product lookup map without synchronous setState in useEffect
    const productsMap = useMemo(() => {
        const sourceMap = buildSourceProductsMap(sourceProduction, liveStoreProducts);
        return { ...sourceMap, ...scannedProductsMap };
    }, [sourceProduction, liveStoreProducts, scannedProductsMap]);

    // Populate form once sourceProduction (edit draft or copy batch) loads
    const initializedSourceUidRef = useRef<string | null>(null);
    useEffect(() => {
        if (!sourceProduction || !activeSourceUid) return;
        if (initializedSourceUidRef.current === activeSourceUid) return;
        initializedSourceUidRef.current = activeSourceUid;

        const isCopying = !isEdit && Boolean(copyFromUid);

        const materials: ProductionMaterialInput[] = (sourceProduction.materials || []).map((m) => {
            const latestAvg = m.product ? resolveProductAverageCost(m.product) : 0;
            return {
                product_uid: m.product_uid,
                kuantitas: isCopying ? 1 : Number(m.kuantitas) || 1,
                harga_satuan: isCopying ? latestAvg || Number(m.harga_satuan) || 0 : Number(m.harga_satuan) || latestAvg || 0,
                keterangan: m.keterangan ?? "",
            };
        });

        const rawCosts = sourceProduction.additional_costs || sourceProduction.additionalCosts || [];
        const additional_costs: ProductionAdditionalCostInput[] = rawCosts.map((c) => ({
            expense_category_uid: c.expense_category_uid || "",
            nama_biaya: c.nama_biaya || "",
            tipe_hitung: (c.tipe_hitung as AdditionalCostCalculationType) || "total",
            tarif: c.tarif ?? 0,
            nominal: Number(c.nominal) || 0,
        }));

        const outputs: ProductionOutputInput[] = (sourceProduction.outputs || []).map((o) => ({
            product_uid: o.product_uid,
            kuantitas: isCopying ? 0 : Number(o.kuantitas) || 0,
            reject_kuantitas: isCopying ? 0 : Number(o.reject_kuantitas) || 0,
            hpp_satuan: isCopying ? null : o.hpp_satuan ?? null,
            update_harga_jual: isCopying ? false : Boolean(o.update_harga_jual),
            harga_jual_baru: isCopying ? null : (o.harga_jual_baru ?? null),
            margin_baru: isCopying ? null : (o.margin_baru ?? null),
        }));

        reset({
            tanggal_mulai: isCopying
                ? todayDate
                : sourceProduction.tanggal_mulai || sourceProduction.tanggal || todayDate,
            tanggal_selesai: isCopying ? null : sourceProduction.tanggal_selesai || null,
            tanggal: isCopying ? todayDate : sourceProduction.tanggal || todayDate,
            cash_account_uid: sourceProduction.cash_account_uid ?? null,
            status: isCopying ? "draft" : sourceProduction.status === "completed" ? "completed" : "draft",
            metode_alokasi: isCopying
                ? PRODUCTION_DEFAULT_ALLOCATION_METHOD
                : sourceProduction.metode_alokasi || PRODUCTION_DEFAULT_ALLOCATION_METHOD,
            catatan: isCopying
                ? sourceProduction.catatan
                    ? `${sourceProduction.catatan} #2`
                    : `Lanjutan ${sourceProduction.nomor_produksi}`
                : sourceProduction.catatan || "",
            materials,
            additional_costs,
            outputs,
        });
    }, [sourceProduction, activeSourceUid, isEdit, copyFromUid, reset, todayDate]);

    const materialsArray = useFieldArray({ control, name: "materials" });
    const additionalCostsArray = useFieldArray({ control, name: "additional_costs" });
    const outputsArray = useFieldArray({ control, name: "outputs" });

    const watchedMaterialsRaw = useWatch({ control, name: "materials" });
    const watchedAdditionalCostsRaw = useWatch({ control, name: "additional_costs" });
    const watchedOutputsRaw = useWatch({ control, name: "outputs" });
    const watchedCashAccountUid = useWatch({ control, name: "cash_account_uid" });
    const watchedMetodeAlokasi = useWatch({ control, name: "metode_alokasi" });

    const watchedMaterials = useMemo(() => watchedMaterialsRaw || [], [watchedMaterialsRaw]);
    const watchedAdditionalCosts = useMemo(
        () => watchedAdditionalCostsRaw || [],
        [watchedAdditionalCostsRaw],
    );
    const watchedOutputs = useMemo(() => watchedOutputsRaw || [], [watchedOutputsRaw]);

    const effectiveMetode = watchedMetodeAlokasi || PRODUCTION_DEFAULT_ALLOCATION_METHOD;

    const summary = useMemo(
        () =>
            calculateProductionSummary({
                materials: watchedMaterials,
                outputs: watchedOutputs,
                additionalCosts: watchedAdditionalCosts,
                productsMap,
                manualHppOverrides,
                metodeAlokasi: effectiveMetode,
            }),
        [
            watchedMaterials,
            watchedOutputs,
            watchedAdditionalCosts,
            productsMap,
            manualHppOverrides,
            effectiveMetode,
        ],
    );

    const selectedCashAccount = useMemo(
        () => cashAccounts.find((acc) => acc.uid === watchedCashAccountUid) || null,
        [cashAccounts, watchedCashAccountUid],
    );

    const isCashBalanceInsufficient = useMemo(() => {
        if (!selectedCashAccount || summary.totalPengeluaranKasBatch <= 0) return false;
        return Number(selectedCashAccount.saldo || 0) < summary.totalPengeluaranKasBatch;
    }, [selectedCashAccount, summary.totalPengeluaranKasBatch]);

    const isLegacyHybridDraft = Boolean(
        isEdit && sourceProduction?.metode_alokasi === "actual_hybrid",
    );

    const copiedFromLabel = useMemo(() => {
        if (isEdit || !copyFromUid || !sourceProduction) return null;
        return `Salinan ${sourceProduction.nomor_produksi}`;
    }, [isEdit, copyFromUid, sourceProduction]);

    // ─── Output Handlers ──────────────────────────────────────────────────────
    const handleOutputProductFound = (product: Product) => {
        setScannedProductsMap((prev) => ({ ...prev, [product.uid]: product }));

        const existingIndex = watchedOutputs.findIndex(
            (o: ProductionOutputInput) => o.product_uid === product.uid,
        );

        if (existingIndex > -1) {
            const currentQty = Number(watchedOutputs[existingIndex]?.kuantitas) || 0;
            setValue(`outputs.${existingIndex}.kuantitas`, currentQty + 1, {
                shouldDirty: true,
                shouldValidate: true,
            });
            toast.info(`Qty bagus "${product.nama}" bertambah (+1)`);
        } else {
            outputsArray.append({
                product_uid: product.uid,
                kuantitas: 1,
                reject_kuantitas: 0,
                hpp_satuan: null,
                update_harga_jual: false,
                harga_jual_baru: null,
                margin_baru: null,
            });
            toast.success(`Produk jadi "${product.nama}" ditambahkan`);
        }
        setLastScannedOutputUid(product.uid);
    };

    const handleAddSeriesProducts = (selectedProducts: Product[]) => {
        if (selectedProducts.length === 0) return;

        const mapPatch: Record<string, Product> = {};
        let addedCount = 0;

        for (const product of selectedProducts) {
            mapPatch[product.uid] = product;
            const exists = watchedOutputs.some((o) => o.product_uid === product.uid);
            if (!exists) {
                outputsArray.append({
                    product_uid: product.uid,
                    kuantitas: 1,
                    reject_kuantitas: 0,
                    hpp_satuan: null,
                    update_harga_jual: false,
                    harga_jual_baru: null,
                    margin_baru: null,
                });
                addedCount++;
            }
        }

        setScannedProductsMap((prev) => ({ ...prev, ...mapPatch }));
        if (addedCount > 0) {
            toast.success(`${addedCount} produk jadi berhasil ditambahkan.`);
        } else {
            toast.info("Semua SKU yang dipilih sudah ada di daftar.");
        }
    };

    const handleRemoveOutputItem = (index: number) => {
        const uid = watchedOutputs[index]?.product_uid;
        outputsArray.remove(index);
        if (uid) {
            setManualHppOverrides((prev) => {
                const next = { ...prev };
                delete next[uid];
                return next;
            });
        }
    };

    const handleToggleManualHpp = (productUid: string, isManual: boolean) => {
        setManualHppOverrides((prev) => ({ ...prev, [productUid]: isManual }));
    };

    // ─── Material Handlers ────────────────────────────────────────────────────
    const handleMaterialProductFound = (product: Product) => {
        setScannedProductsMap((prev) => ({ ...prev, [product.uid]: product }));

        const existingIndex = watchedMaterials.findIndex(
            (m: ProductionMaterialInput) => m.product_uid === product.uid,
        );

        if (existingIndex > -1) {
            const currentQty = Number(watchedMaterials[existingIndex]?.kuantitas) || 0;
            setValue(`materials.${existingIndex}.kuantitas`, Number((currentQty + 1).toFixed(2)), {
                shouldDirty: true,
                shouldValidate: true,
            });
            toast.info(`Pemakaian bahan "${product.nama}" bertambah (+1)`);
        } else {
            materialsArray.append({
                product_uid: product.uid,
                kuantitas: 1,
                harga_satuan: resolveProductAverageCost(product),
                keterangan: "",
            });
            toast.success(`Bahan baku "${product.nama}" ditambahkan`);
        }
        setLastScannedMaterialUid(product.uid);
    };

    // ─── Batch Expense Handlers (Card 3) ──────────────────────────────────────
    const handleAddAdditionalCost = () => {
        additionalCostsArray.append({
            expense_category_uid: "",
            nama_biaya: "",
            tipe_hitung: "per_unit",
            tarif: 0,
            nominal: 0,
        });
    };

    const handleRemoveAdditionalCost = (index: number) => {
        additionalCostsArray.remove(index);
        if (additionalCostsArray.fields.length <= 1) {
            setValue("cash_account_uid", null, { shouldDirty: true });
        }
    };

    // ─── Payload Builder & Submissions ────────────────────────────────────────
    const buildPayload = (
        data: ProductionCreateInput,
        targetStatus: "draft" | "completed",
    ): ProductionCreateInput => {
        const preservedSourceCosts =
            isEdit &&
            !canManageBatchExpenses &&
            sourceProduction?.additional_costs &&
            sourceProduction.additional_costs.length > 0
                ? sourceProduction.additional_costs
                      .filter((c) => Boolean(c.expense_category_uid))
                      .map((c) => ({
                          expense_category_uid: c.expense_category_uid || "",
                          nama_biaya: c.nama_biaya?.trim() || null,
                          tipe_hitung: c.tipe_hitung || "total",
                          tarif: c.tipe_hitung === "per_unit" ? Number(c.tarif) || 0 : null,
                          nominal: c.tipe_hitung === "total" ? Number(c.nominal) || 0 : null,
                      }))
                : null;

        const sanitizedAdditionalCosts = preservedSourceCosts
            ? preservedSourceCosts
            : canManageBatchExpenses
              ? (data.additional_costs || []).map((c) => ({
                    expense_category_uid: c.expense_category_uid,
                    nama_biaya: c.nama_biaya?.trim() || null,
                    tipe_hitung: c.tipe_hitung || "total",
                    tarif: c.tipe_hitung === "per_unit" ? Number(c.tarif) || 0 : null,
                    nominal: c.tipe_hitung === "total" ? Number(c.nominal) || 0 : null,
                }))
              : [];

        return {
            tanggal_mulai: data.tanggal_mulai,
            tanggal_selesai:
                data.tanggal_selesai || (targetStatus === "completed" ? data.tanggal_mulai : null),
            tanggal: data.tanggal_mulai,
            cash_account_uid: preservedSourceCosts
                ? sourceProduction?.cash_account_uid || null
                : canManageBatchExpenses && sanitizedAdditionalCosts.length > 0
                  ? data.cash_account_uid || null
                  : null,
            status: targetStatus,
            metode_alokasi: data.metode_alokasi || PRODUCTION_DEFAULT_ALLOCATION_METHOD,
            catatan: data.catatan?.trim() || null,
            materials: data.materials.map((m) => {
                const prod = productsMap[m.product_uid];
                return {
                    product_uid: m.product_uid,
                    kuantitas: Number(m.kuantitas),
                    harga_satuan: Number(m.harga_satuan) || resolveProductAverageCost(prod),
                    keterangan: m.keterangan?.trim() || null,
                };
            }),
            additional_costs: sanitizedAdditionalCosts,
            outputs: data.outputs.map((o) => {
                const isManual = Boolean(manualHppOverrides[o.product_uid]);
                const hargaBaru =
                    o.update_harga_jual && Number(o.harga_jual_baru) > 0
                        ? Number(o.harga_jual_baru)
                        : null;
                return {
                    product_uid: o.product_uid,
                    kuantitas: Number(o.kuantitas) || 0,
                    reject_kuantitas: Number(o.reject_kuantitas) || 0,
                    hpp_satuan: isManual && Number(o.hpp_satuan) > 0 ? Number(o.hpp_satuan) : null,
                    update_harga_jual: Boolean(o.update_harga_jual && hargaBaru),
                    harga_jual_baru: hargaBaru,
                    margin_baru: o.margin_baru ?? null,
                };
            }),
        };
    };

    const submitProduction = async (data: ProductionCreateInput, targetStatus: "draft" | "completed") => {
        if (targetStatus === "completed" && summary.hasInsufficientStock) {
            toast.error(
                "Stok bahan baku belum mencukupi. Simpan sebagai Draft dan buka Penerimaan Barang terlebih dahulu.",
            );
            return;
        }

        if (targetStatus === "completed" && isCashBalanceInsufficient) {
            toast.error(
                `Saldo akun kas "${selectedCashAccount?.nama || "-"}" tidak mencukupi untuk pengeluaran batch.`,
            );
            return;
        }

        const payload = buildPayload(data, targetStatus);

        try {
            if (isEdit && productionUid) {
                const res = await updateMutation.mutateAsync({ uid: productionUid, data: payload });
                toast.success(
                    targetStatus === "completed"
                        ? "Produksi berhasil diperbarui & diselesaikan!"
                        : "Draft produksi berhasil diperbarui.",
                );
                router.push(
                    targetStatus === "completed"
                        ? `/admin/manufacturing/production/${res.data.uid}`
                        : ROUTES.ADMIN_PRODUCTION,
                );
            } else {
                const res = await createMutation.mutateAsync(payload);
                toast.success(
                    targetStatus === "completed"
                        ? "Batch produksi berhasil disimpan & diselesaikan!"
                        : "Draft produksi berhasil disimpan.",
                );
                router.push(
                    targetStatus === "completed"
                        ? `/admin/manufacturing/production/${res.data.uid}`
                        : ROUTES.ADMIN_PRODUCTION,
                );
            }
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menyimpan transaksi produksi.");
        }
    };

    const handleSaveDraft = () => {
        if (isPending) return;
        setValue("status", "draft");
        handleSubmit(
            (data) => submitProduction(data, "draft"),
            () => {
                toast.error("Lengkapi minimal 1 bahan baku dan 1 barang jadi untuk menyimpan draft.");
            },
        )();
    };

    const handleComplete = () => {
        if (isPending) return;
        setValue("status", "completed");
        handleSubmit(
            (data) => submitProduction(data, "completed"),
            (formErrors) => {
                if (formErrors.cash_account_uid?.message) {
                    toast.error(formErrors.cash_account_uid.message);
                } else {
                    toast.error("Periksa kembali kelengkapan barang jadi, bahan baku, dan pengeluaran.");
                }
            },
        )();
    };

    const handleSaveDraftAndRedirectReceiving = async () => {
        if (isPending) return;
        const currentValues = getValues();
        const hasMinimumDraftData =
            (currentValues.materials?.length || 0) > 0 &&
            (currentValues.outputs?.length || 0) > 0;

        if (!hasMinimumDraftData) {
            const returnUrl =
                isEdit && productionUid
                    ? ROUTES.ADMIN_PRODUCTION_EDIT(productionUid)
                    : ROUTES.ADMIN_PRODUCTION_CREATE;
            router.push(`/admin/purchase/receiving/new?returnTo=${encodeURIComponent(returnUrl)}`);
            return;
        }

        setIsSavingDraftForReceiving(true);
        try {
            // Skip invalid additional_costs lacking expense_category_uid when quick-saving draft
            const cleanValues: ProductionCreateInput = {
                ...currentValues,
                status: "draft",
                additional_costs: (currentValues.additional_costs || []).filter(
                    (c) => Boolean(c.expense_category_uid),
                ),
            };
            const payload = buildPayload(cleanValues, "draft");

            let savedUid = productionUid;
            if (isEdit && productionUid) {
                const res = await updateMutation.mutateAsync({ uid: productionUid, data: payload });
                savedUid = res.data.uid;
            } else {
                const res = await createMutation.mutateAsync(payload);
                savedUid = res.data.uid;
            }

            toast.success("Draft produksi disimpan. Silakan terima stok bahan baku.");
            const returnTo = savedUid
                ? ROUTES.ADMIN_PRODUCTION_EDIT(savedUid)
                : ROUTES.ADMIN_PRODUCTION_CREATE;
            router.push(`/admin/purchase/receiving/new?returnTo=${encodeURIComponent(returnTo)}`);
        } catch (err: unknown) {
            toast.error(getErrorMessage(err) || "Gagal menyimpan draft sebelum ke Penerimaan Barang.");
        } finally {
            setIsSavingDraftForReceiving(false);
        }
    };

    const isPending =
        createMutation.isPending || updateMutation.isPending || isSavingDraftForReceiving;

    return {
        methods,
        materialsArray,
        additionalCostsArray,
        outputsArray,
        productsMap,
        watchedMaterials,
        watchedAdditionalCosts,
        watchedOutputs,
        summary,
        canManageBatchExpenses,
        cashAccounts,
        selectedCashAccount,
        isCashBalanceInsufficient,
        isLoadingCashAccounts,
        nonRecurringCategories,
        recurringCategories,
        sortedExpenseCategories,
        isLoadingExpenseCategories,
        lastScannedMaterialUid,
        setLastScannedMaterialUid,
        lastScannedOutputUid,
        setLastScannedOutputUid,
        handleOutputProductFound,
        handleAddSeriesProducts,
        handleRemoveOutputItem,
        handleToggleManualHpp,
        handleMaterialProductFound,
        handleAddAdditionalCost,
        handleRemoveAdditionalCost,
        handleSaveDraft,
        handleComplete,
        handleSaveDraftAndRedirectReceiving,
        isPending,
        isEdit,
        isDetailLoading,
        isLegacyHybridDraft,
        copiedFromLabel,
        hasManagePermission,
        sessionStatus,
        sourceProduction,
        router,
    };
}
