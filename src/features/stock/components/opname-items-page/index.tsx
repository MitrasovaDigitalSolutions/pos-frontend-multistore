"use client";

import type { CommandOption } from "@/components/ui/command-select";
import { useSession } from "next-auth/react";
import { hasPermission, hasRole } from "@/constants/roles";
import { useBranchPolicy } from "@/hooks/use-branch-policy";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { OPNAME_STATUS } from "@/constants/stock";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ROUTES } from "@/constants/routes";
import { useBrands } from "@/features/master/brands/api/brands-api";
import { useCategories } from "@/features/master/categories/api/categories-api";
import type { Product } from "@/features/master/products/types";
import { useOpnameUIStore } from "@/stores/opname-items-store";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  useDeleteOpnameItemRow,
  useFinalizeOpname,
  useOpnameDetail,
  useOpnameItems,
  useScanOpnameItem,
  useUpdateOpname,
  useUpdateOpnameItemRow,
} from "../../api/stock-api";
import type { OpnameItem } from "../../types";
import {
  MOCK_OPNAME,
  MOCK_OPNAME_ITEMS,
  MOCK_OPNAME_UID,
  MOCK_SCANNED_OPNAME_ITEM,
} from "../../tutorial/constants/stock-tutorial-constants";
import { EditHeaderDialog } from "./edit-header-dialog";
import { ImportOpnameDraftDialog } from "./import-opname-draft-dialog";
import { OpnameInstructions } from "./opname-instructions";
import { OpnameItemsHeader } from "./opname-items-header";
import { OpnameItemsMobileBar } from "./opname-items-mobile-bar";
import { OpnameItemsTable } from "./opname-items-table";
import { OpnameScannerCard } from "./opname-scanner-card";
import { OpnameStatsCards } from "./opname-stats-cards";

interface OpnameItemsPageProps {
  opnameId: string;
}

export function OpnameItemsPage({ opnameId }: OpnameItemsPageProps) {
  const router = useRouter();
  const isMockTutorial = opnameId === MOCK_OPNAME_UID;
  const { data: session } = useSession();
  const userRoles = session?.user?.roles || [];
  const userPermissions = session?.user?.permissions || [];
  const hasManageInventory =
    hasRole(userRoles, "admin") ||
    hasPermission(userRoles, userPermissions, "manage_inventory");
  const canStockOpname = useBranchPolicy("branch_can_stock_opname");

  // ── UI Filter Store ──
  const page = useOpnameUIStore((state) => state.page);
  const perPage = useOpnameUIStore((state) => state.perPage);
  const search = useOpnameUIStore((state) => state.search);
  const filterSelisih = useOpnameUIStore((state) => state.filterSelisih);
  const setFilterSelisih = useOpnameUIStore((state) => state.setFilterSelisih);
  const sortBy = useOpnameUIStore((state) => state.sortBy);
  const sortOrder = useOpnameUIStore((state) => state.sortOrder);
  const resetFilters = useOpnameUIStore((state) => state.resetFilters);

  const [showClassification, setShowClassification] = useState(false);
  const [hasRequestedClassification, setHasRequestedClassification] = useState(false);

  useEffect(() => {
    resetFilters();
  }, [opnameId, resetFilters]);

  const handleToggleClassification = useCallback(() => {
    setHasRequestedClassification(true);
    setShowClassification((prev) => !prev);
  }, []);

  const handleExpandClassification = useCallback(() => {
    setHasRequestedClassification(true);
  }, []);

  // ── Queries & Mutations ──
  const { data: rawOpname, isLoading: rawOpnameLoading, refetch: refetchDetail } = useOpnameDetail(isMockTutorial ? null : opnameId);
  const {
    data: rawItemsResponse,
    isLoading: rawItemsLoading,
    isFetching: rawItemsFetching,
    refetch: refetchItems,
  } = useOpnameItems(isMockTutorial ? null : opnameId, {
    page,
    per_page: perPage,
    search: search || undefined,
    filter_selisih: filterSelisih !== "all" ? filterSelisih : undefined,
    sort_by: sortBy,
    sort_order: sortOrder,
  });

  const [mockItems, setMockItems] = useState<OpnameItem[]>(() =>
    isMockTutorial ? [...MOCK_OPNAME_ITEMS] : []
  );

  // Lazy-load 500-row master category & brand lists only when user opens Kategori & Brand
  const { data: categoriesData, isLoading: isCategoriesLoading } = useCategories(
    { per_page: 500 },
    { enabled: hasRequestedClassification }
  );
  const { data: brandsData, isLoading: isBrandsLoading } = useBrands(
    { per_page: 500 },
    { enabled: hasRequestedClassification }
  );
  const isClassificationLoading =
    hasRequestedClassification && (isCategoriesLoading || isBrandsLoading);

  const categories = useMemo(() => categoriesData?.data || [], [categoriesData?.data]);
  const brands = useMemo(() => brandsData?.data || [], [brandsData?.data]);

  const categoryOptions: CommandOption[] = useMemo(
    () => [
      { value: "", label: "Tanpa Kategori" },
      ...categories.map((c) => ({
        value: String(c.uid),
        label: c.nama,
      })),
    ],
    [categories]
  );

  const brandOptions: CommandOption[] = useMemo(
    () => [
      { value: "", label: "Tanpa Brand" },
      ...brands.map((b) => ({
        value: String(b.uid),
        label: b.nama,
      })),
    ],
    [brands]
  );

  const updateOpname = useUpdateOpname();
  const scanOpnameItem = useScanOpnameItem();
  const { mutate: updateSingleItemMutate } = useUpdateOpnameItemRow();
  const { mutate: deleteSingleItemMutate } = useDeleteOpnameItemRow();
  const finalizeOpname = useFinalizeOpname();

  const [isConfirmFinalizeOpen, setIsConfirmFinalizeOpen] = useState(false);
  const [isEditHeaderOpen, setIsEditHeaderOpen] = useState(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);
  const [isImportDraftOpen, setIsImportDraftOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  /** Last scan feedback state — shown inline in scanner card */
  const [lastScanFeedback, setLastScanFeedback] = useState<{
    type: "added" | "incremented";
    productName: string;
    qty: number;
  } | null>(null);

  // Listen to tutorial events
  useEffect(() => {
    const handleInjectItem = () => {
      setMockItems((prev) => {
        const existingIdx = prev.findIndex(
          (i) => i.barcode === MOCK_SCANNED_OPNAME_ITEM.barcode || i.uid === MOCK_SCANNED_OPNAME_ITEM.uid
        );
        if (existingIdx >= 0) {
          const next = [...prev];
          const cur = next[existingIdx];
          const nextQty = (Number(cur.stok_fisik) || 0) + 1;
          const diff = nextQty - (Number(cur.stok_sistem) || 0);
          next[existingIdx] = { ...cur, stok_fisik: nextQty, selisih: diff };
          const productName = cur.nama || cur.product?.nama || "Produk";
          setLastScanFeedback({
            type: "incremented",
            productName,
            qty: nextQty,
          });
          toast.success(`Jumlah ${productName} (+1): ${nextQty} pcs`);
          return next;
        } else {
          const productName = MOCK_SCANNED_OPNAME_ITEM.nama || "Produk";
          setLastScanFeedback({
            type: "added",
            productName,
            qty: 1,
          });
          toast.success(`Ditambahkan: ${productName} (1 pcs)`);
          return [MOCK_SCANNED_OPNAME_ITEM, ...prev];
        }
      });
      setTimeout(() => setLastScanFeedback(null), 3000);
    };

    const handleOpenDialog = (e: CustomEvent<{ dialog?: string }>) => {
      if (e.detail?.dialog === "finalize") {
        setIsConfirmFinalizeOpen(true);
      }
    };

    const handleCloseDialog = () => {
      setIsConfirmFinalizeOpen(false);
    };

    const handleCleanup = () => {
      setMockItems([...MOCK_OPNAME_ITEMS]);
      setIsConfirmFinalizeOpen(false);
    };

    window.addEventListener("stock-tutorial-inject-item", handleInjectItem as EventListener);
    window.addEventListener("stock-tutorial-open-dialog", handleOpenDialog as EventListener);
    window.addEventListener("stock-tutorial-close-dialog", handleCloseDialog as EventListener);
    window.addEventListener("stock-tutorial-cleanup", handleCleanup as EventListener);

    return () => {
      window.removeEventListener("stock-tutorial-inject-item", handleInjectItem as EventListener);
      window.removeEventListener("stock-tutorial-open-dialog", handleOpenDialog as EventListener);
      window.removeEventListener("stock-tutorial-close-dialog", handleCloseDialog as EventListener);
      window.removeEventListener("stock-tutorial-cleanup", handleCleanup as EventListener);
    };
  }, []);

  const barcodeInputRef = useRef<HTMLInputElement | null>(null);

  const scrollToInput = useCallback(() => {
    const element = document.getElementById("barcode-scanner-section");
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => {
        const inputEl = element.querySelector("input");
        if (inputEl) {
          inputEl.focus();
        }
      }, 250);
    }
  }, []);

  const handleFocusBarcode = useCallback(() => {
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
      barcodeInputRef.current.select();
    } else {
      scrollToInput();
    }
  }, [scrollToInput]);

  // ── Scan barcode / product found handler: ALWAYS hits backend endpoint ──
  const handleProductFound = async (product: Product) => {
    if (!product.barcode) {
      toast.error("Produk tidak memiliki barcode.");
      return;
    }
    await handleScanDirectBarcode(product.barcode, product.nama);
  };

  const handleScanDirectBarcode = async (barcode: string, fallbackName?: string) => {
    const trimmed = barcode.trim();
    if (!trimmed) return;

    if (isMockTutorial) {
      const existing = mockItems.find((i) => i.barcode === trimmed);
      if (existing) {
        const nextQty = (Number(existing.stok_fisik) || 0) + 1;
        const diff = nextQty - (Number(existing.stok_sistem) || 0);
        setMockItems((prev) =>
          prev.map((i) => (i.uid === existing.uid ? { ...i, stok_fisik: nextQty, selisih: diff } : i))
        );
        const productName = existing.nama || existing.product?.nama || "Produk";
        setLastScanFeedback({
          type: "incremented",
          productName,
          qty: nextQty,
        });
        toast.success(`Jumlah ${productName} (+1): ${nextQty} pcs`);
      } else {
        const productName = fallbackName || `Produk Barcode ${trimmed}`;
        const newItem: OpnameItem = {
          ...MOCK_SCANNED_OPNAME_ITEM,
          barcode: trimmed,
          nama: productName,
        };
        setMockItems((prev) => [newItem, ...prev]);
        setLastScanFeedback({
          type: "added",
          productName,
          qty: 1,
        });
        toast.success(`Ditambahkan: ${productName} (1 pcs)`);
      }
      setTimeout(() => setLastScanFeedback(null), 3000);
      return;
    }

    try {
      const res = await scanOpnameItem.mutateAsync({
        uid: opnameId,
        data: { barcode: trimmed },
      });

      const updatedItem = res.data;
      const productName = updatedItem.product?.nama || updatedItem.nama || fallbackName || `Barcode: ${trimmed}`;
      const isExisting = (Number(updatedItem.stok_fisik) || 0) > 1;

      setLastScanFeedback({
        type: isExisting ? "incremented" : "added",
        productName,
        qty: Number(updatedItem.stok_fisik) || 1,
      });

      toast.success(
        isExisting
          ? `Jumlah ${productName} (+1): ${updatedItem.stok_fisik} pcs`
          : `Ditambahkan: ${productName} (1 pcs)`
      );

      setTimeout(() => setLastScanFeedback(null), 3000);
    } catch (err: unknown) {
      const error = err as { message?: string };
      toast.error(error.message || `Gagal mencatat barcode "${trimmed}".`);
    }
  };

  // ── Single row updates ──
  const handleUpdateQty = useCallback(
    (itemUid: string, qty: number) => {
      if (isMockTutorial) {
        setMockItems((prev) =>
          prev.map((item) => {
            if (item.uid === itemUid) {
              const diff = qty - (Number(item.stok_sistem) || 0);
              return { ...item, stok_fisik: qty, selisih: diff };
            }
            return item;
          })
        );
        return;
      }

      updateSingleItemMutate({
        opnameUid: opnameId,
        itemUid,
        data: { stok_fisik: qty },
      });
    },
    [isMockTutorial, opnameId, updateSingleItemMutate]
  );

  const handleUpdateField = useCallback(
    (
      itemUid: string,
      field: "alasan" | "brand_uid" | "category_uid",
      value: string | null
    ) => {
      if (isMockTutorial) {
        setMockItems((prev) =>
          prev.map((item) => {
            if (item.uid === itemUid) {
              return { ...item, [field]: value };
            }
            return item;
          })
        );
        return;
      }

      updateSingleItemMutate({
        opnameUid: opnameId,
        itemUid,
        data: { [field]: value },
      });
    },
    [isMockTutorial, opnameId, updateSingleItemMutate]
  );

  const handleRemoveItem = useCallback(
    (itemUid: string) => {
      if (isMockTutorial) {
        setMockItems((prev) => prev.filter((item) => item.uid !== itemUid));
        toast.success("Barang dihapus dari daftar opname.");
        return;
      }

      deleteSingleItemMutate(
        { opnameUid: opnameId, itemUid },
        {
          onSuccess: () => {
            toast.success("Barang dihapus dari daftar opname.");
          },
          onError: (err) => {
            toast.error(err.message || "Gagal menghapus barang.");
          },
        }
      );
    },
    [isMockTutorial, opnameId, deleteSingleItemMutate]
  );

  const handleImportDraftSuccess = async () => {
    setIsSyncing(true);
    try {
      await Promise.all([refetchDetail(), refetchItems()]);
      toast.success("Draf opname dari file Excel berhasil dimuat.");
    } catch (err: unknown) {
      const error = err as { message?: string };
      toast.error(error.message || "Gagal memperbarui data opname.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFinalize = async () => {
    const totalCount = itemsResponse?.summary?.total_count ?? itemsResponse?.meta?.total ?? 0;
    if (totalCount === 0) {
      toast.error("Harap tambahkan minimal 1 barang sebelum finalisasi.");
      return;
    }

    if (isMockTutorial) {
      setIsConfirmFinalizeOpen(false);
      toast.success("Proses finalisasi stock opname selesai!");
      router.push(ROUTES.ADMIN_STOCK);
      return;
    }

    try {
      await finalizeOpname.mutateAsync(opnameId);
      toast.success("Proses finalisasi stock opname selesai!");
      router.push(ROUTES.ADMIN_STOCK);
    } catch (err: unknown) {
      const error = err as { message?: string };
      toast.error(error.message || "Gagal memfinalisasi stock opname.");
    } finally {
      setIsConfirmFinalizeOpen(false);
    }
  };

  const handleSaveCatatan = async (catatan: string) => {
    try {
      await updateOpname.mutateAsync({
        uid: opnameId,
        data: { catatan },
      });
      toast.success("Catatan opname berhasil diperbarui.");
      return true;
    } catch (err: unknown) {
      const error = err as { message?: string };
      toast.error(error.message || "Gagal memperbarui catatan opname.");
      return false;
    }
  };

  const opname = isMockTutorial ? MOCK_OPNAME : rawOpname;
  const opnameLoading = isMockTutorial ? false : rawOpnameLoading;

  const itemsResponse = isMockTutorial
    ? (() => {
        const allItems = [...mockItems];
        const total = allItems.length;
        const match = allItems.filter((i) => (Number(i.stok_fisik) || 0) === (Number(i.stok_sistem) || 0)).length;
        const positive = allItems.filter((i) => (Number(i.stok_fisik) || 0) > (Number(i.stok_sistem) || 0)).length;
        const negative = allItems.filter((i) => (Number(i.stok_fisik) || 0) < (Number(i.stok_sistem) || 0)).length;

        let filtered = allItems;
        if (search) {
          const lower = search.toLowerCase();
          filtered = filtered.filter(
            (i) => i.nama?.toLowerCase().includes(lower) || i.barcode?.toLowerCase().includes(lower)
          );
        }
        if (filterSelisih === "diff") {
          filtered = filtered.filter((i) => (Number(i.stok_fisik) || 0) !== (Number(i.stok_sistem) || 0));
        } else if (filterSelisih === "match") {
          filtered = filtered.filter((i) => (Number(i.stok_fisik) || 0) === (Number(i.stok_sistem) || 0));
        } else if (filterSelisih === "plus") {
          filtered = filtered.filter((i) => (Number(i.stok_fisik) || 0) > (Number(i.stok_sistem) || 0));
        } else if (filterSelisih === "minus") {
          filtered = filtered.filter((i) => (Number(i.stok_fisik) || 0) < (Number(i.stok_sistem) || 0));
        }

        return {
          data: filtered,
          meta: {
            current_page: 1,
            from: 1,
            last_page: 1,
            per_page: 25,
            to: filtered.length,
            total: filtered.length,
          },
          summary: {
            total_count: total,
            match_count: match,
            positive_count: positive,
            negative_count: negative,
          },
        };
      })()
    : rawItemsResponse;

  const itemsLoading = isMockTutorial ? false : rawItemsLoading;
  const itemsFetching = isMockTutorial ? false : rawItemsFetching;

  if (!isMockTutorial && !hasManageInventory) {
    return (
      <AccessDeniedState
        title="Akses Ditolak"
        description="Anda tidak memiliki izin untuk mengelola sesi stock opname."
        requiredPermission="manage_inventory"
        showBackButton={true}
      />
    );
  }

  if (!isMockTutorial && !canStockOpname) {
    return (
      <AccessDeniedState
        title="Stock Opname Dinonaktifkan"
        description="Sesi stock opname mandiri di toko cabang dinonaktifkan oleh kebijakan Toko Pusat."
        showBackButton={true}
      />
    );
  }

  if (opnameLoading || !opname) {
    return (
      <div className="space-y-4 animate-pulse p-4">
        <div className="h-10 bg-slate-100 rounded-xl w-1/3" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 bg-slate-100 rounded-xl" />
          ))}
        </div>
        <div className="h-16 bg-slate-100 rounded-xl" />
        <div className="h-64 bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (!isMockTutorial && opname.status !== OPNAME_STATUS.DRAFT) {
    return (
      <AccessDeniedState
        title="Status Terkunci"
        description="Hanya Stock Opname berstatus Draft yang dapat diubah."
        showBackButton={true}
      />
    );
  }

  const items = (itemsResponse?.data || []) as OpnameItem[];
  const summary = itemsResponse?.summary || {
    total_count: itemsResponse?.meta?.total ?? 0,
    match_count: 0,
    positive_count: 0,
    negative_count: 0,
  };
  const totalCount = summary.total_count;

  const stats = {
    match: summary.match_count,
    positive: summary.positive_count,
    negative: summary.negative_count,
  };

  return (
    <div className="space-y-2.5 sm:space-y-3 pb-28 sm:pb-8">
      {/* ── Compact Header / Actions ── */}
      <OpnameItemsHeader
        opname={opname}
        itemsCount={totalCount}
        isPendingFinalize={finalizeOpname.isPending}
        isInstructionsOpen={isInstructionsOpen}
        onToggleInstructions={() => setIsInstructionsOpen(!isInstructionsOpen)}
        onOpenEditHeader={() => setIsEditHeaderOpen(true)}
        onOpenImportExcel={() => setIsImportDraftOpen(true)}
        onOpenFinalize={() => setIsConfirmFinalizeOpen(true)}
        onBack={() => router.push(ROUTES.ADMIN_STOCK)}
      />

      {/* ── Collapsible Guide ── */}
      <OpnameInstructions
        open={isInstructionsOpen}
        onClose={() => setIsInstructionsOpen(false)}
      />

      {/* ── Compact Statistics ── */}
      <OpnameStatsCards
        totalCount={totalCount}
        matchCount={stats.match}
        positiveCount={stats.positive}
        negativeCount={stats.negative}
        isLoading={itemsLoading || isSyncing}
        activeFilter={filterSelisih}
        onFilterChange={setFilterSelisih}
      />

      {/* ── Scanner Card with Inline Feedback ── */}
      <OpnameScannerCard
        disabled={scanOpnameItem.isPending || isSyncing}
        onProductFound={handleProductFound}
        onScanDirectBarcode={handleScanDirectBarcode}
        lastScanFeedback={lastScanFeedback}
      />

      {/* ── Items Table with Integrated Search & View Modes ── */}
      <OpnameItemsTable
        items={items}
        meta={itemsResponse?.meta}
        isLoading={itemsLoading}
        isFetching={itemsFetching}
        categoryOptions={categoryOptions}
        brandOptions={brandOptions}
        showClassification={showClassification}
        onToggleClassification={handleToggleClassification}
        onExpandClassification={handleExpandClassification}
        isClassificationLoading={isClassificationLoading}
        onUpdateQty={handleUpdateQty}
        onUpdateField={handleUpdateField}
        onRemoveItem={handleRemoveItem}
        onFocusBarcode={handleFocusBarcode}
        isSyncing={isSyncing}
      />

      {/* ── Mobile Sticky Bottom Action Bar ── */}
      <OpnameItemsMobileBar
        itemsCount={totalCount}
        stats={stats}
        isPendingFinalize={finalizeOpname.isPending}
        onOpenFinalize={() => setIsConfirmFinalizeOpen(true)}
      />

      {/* ── Confirm Finalize Dialog ── */}
      <ConfirmDialog
        open={isConfirmFinalizeOpen}
        onOpenChange={setIsConfirmFinalizeOpen}
        title="Finalisasi Stock Opname?"
        description="Setelah difinalisasi, stok semua produk dalam daftar ini akan langsung diperbarui ke sistem dan penyesuaian stok akan tercatat otomatis. Aksi ini tidak dapat dibatalkan."
        confirmText={
          finalizeOpname.isPending ? "Memproses..." : "Ya, Finalisasi Stok"
        }
        cancelText="Batal"
        onConfirm={handleFinalize}
        variant="primary"
      />

      <EditHeaderDialog
        open={isEditHeaderOpen}
        onOpenChange={setIsEditHeaderOpen}
        opname={opname}
        onSave={handleSaveCatatan}
        isPending={updateOpname.isPending}
      />

      <ImportOpnameDraftDialog
        open={isImportDraftOpen}
        onOpenChange={setIsImportDraftOpen}
        opnameUid={opnameId}
        nomorOpname={opname.nomor_opname}
        onImportSuccess={handleImportDraftSuccess}
      />
    </div>
  );
}

