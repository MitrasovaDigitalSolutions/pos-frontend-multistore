"use client";

import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { useActiveStoreStore } from "@/stores/active-store-store";
import { useTransferTutorialStore } from "@/stores/transfer-tutorial-store";
import { IconAlertCircle, IconCircleX } from "@tabler/icons-react";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  useCancelStockTransfer,
  useFinalizeStockTransfer,
  useReceiveStockTransfer,
  useStockTransferDetail,
  useValidateStockTransferItem,
} from "../api/stock-transfer-api";
import { JENIS_SELISIH, TRANSFER_SHIPMENT_STATUS, TRANSFER_STATUS } from "../constants";
import {
  MOCK_INCOMING_STOCK_TRANSFER,
  MOCK_INCOMING_STOCK_TRANSFER_UID,
  MOCK_VALIDATION_STOCK_TRANSFER,
  MOCK_VALIDATION_STOCK_TRANSFER_UID,
} from "../tutorial/constants/transfer-tutorial-constants";

import { hasPermission, hasRole } from "@/constants/roles";
import { AccessDeniedState } from "@/components/ui/access-denied-state";
import { AppButton } from "@/components/shared/app-button";
import { BaseDialog } from "@/components/ui/base-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";

import type { StockTransferItem } from "../types";
import { TransferDetailHeader } from "./detail/transfer-detail-header";
import { TransferDetailInfoCards } from "./detail/transfer-detail-info-cards";
import { TransferDetailItemsTable } from "./detail/transfer-detail-items-table";
import { TransferDetailStepper } from "./detail/transfer-detail-stepper";
import type { ReceiveFormValues } from "./detail/types";

interface TransferDetailPageProps {
  uid: string;
}

export function TransferDetailPage({ uid }: TransferDetailPageProps) {
  const router = useAppRouter();
  const { data: session } = useSession();
  const activeStoreUid = useActiveStoreStore((state) => state.activeStoreUid);
  const isTutorialRunning = useTransferTutorialStore((state) => state.isRunning);
  const isMock = uid.startsWith("mock-");

  useEffect(() => {
    if (!isTutorialRunning && uid.startsWith("mock-")) {
      router.push(ROUTES.ADMIN_STOCK_TRANSFERS);
    }
  }, [isTutorialRunning, uid, router]);

  const {
    data: realTransfer,
    isLoading: realIsLoading,
    isFetching: realIsFetching,
    error: realError,
  } = useStockTransferDetail(isMock ? "" : uid);
  const finalize = useFinalizeStockTransfer();
  const receive = useReceiveStockTransfer();
  const validate = useValidateStockTransferItem();
  const cancel = useCancelStockTransfer();

  const [mockItems, setMockItems] = useState<StockTransferItem[] | null>(null);

  const transfer = useMemo(() => {
    if (isTutorialRunning && uid === MOCK_INCOMING_STOCK_TRANSFER_UID) {
      return {
        ...MOCK_INCOMING_STOCK_TRANSFER,
        items: mockItems || MOCK_INCOMING_STOCK_TRANSFER.items,
        store_uid_destination: activeStoreUid || MOCK_INCOMING_STOCK_TRANSFER.store_uid_destination,
        destination_store: {
          uid: activeStoreUid || "mock-store-cabang",
          nama: session?.user?.stores?.find((s) => s.uid === activeStoreUid)?.nama || "Cabang Anda (Penerima)",
          is_central: false,
        },
      };
    }
    if (isTutorialRunning && uid === MOCK_VALIDATION_STOCK_TRANSFER_UID) {
      return {
        ...MOCK_VALIDATION_STOCK_TRANSFER,
        items: mockItems || MOCK_VALIDATION_STOCK_TRANSFER.items,
        store_uid_source: activeStoreUid || MOCK_VALIDATION_STOCK_TRANSFER.store_uid_source,
        source_store: {
          uid: activeStoreUid || "mock-store-asal",
          nama: session?.user?.stores?.find((s) => s.uid === activeStoreUid)?.nama || "Cabang Anda (Toko Asal)",
          is_central: false,
        },
      };
    }
    return realTransfer;
  }, [isTutorialRunning, uid, realTransfer, mockItems, activeStoreUid, session]);

  const isLoading = isMock ? false : realIsLoading;
  const isFetching = isMock ? false : realIsFetching;
  const error = isMock ? null : realError;

  const formMethods = useForm<ReceiveFormValues>({
    defaultValues: {
      items: [],
    },
  });
  const { getValues: getReceiveFormValues, reset: resetReceiveForm } = formMethods;
  const lastItemsSignatureRef = useRef<string>("");

  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [processingItemUid, setProcessingItemUid] = useState<string | null>(null);
  const [validatingItemUid, setValidatingItemUid] = useState<string | null>(null);

  // Fixed Array Index Order Ref to prevent row shifting when refetching
  const initialOrderRef = useRef<string[]>([]);

  useEffect(() => {
    initialOrderRef.current = [];
    lastItemsSignatureRef.current = "";
  }, [uid]);

  useEffect(() => {
    if (transfer?.items && initialOrderRef.current.length === 0) {
      initialOrderRef.current = transfer.items.map((it) => it.uid);
    }
  }, [transfer?.items]);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const items = useMemo(() => {
    if (!transfer?.items) return [];
    const list = [...transfer.items];
    // eslint-disable-next-line react-hooks/refs
    const orderMap = new Map(initialOrderRef.current.map((itemUid, idx) => [itemUid, idx]));

    return list.sort((a, b) => {
      const idxA = orderMap.get(a.uid) ?? 999;
      const idxB = orderMap.get(b.uid) ?? 999;
      return idxA - idxB;
    });
  }, [transfer?.items]);

  useEffect(() => {
    if (items && items.length > 0) {
      const signature = items
        .map((item) =>
          [
            item.uid,
            item.status ?? "",
            item.kuantitas ?? "",
            item.kuantitas_diterima ?? "",
            item.validated_at ?? "",
            item.kuantitas_return ?? "",
            item.kuantitas_koreksi ?? "",
            item.keterangan ?? "",
          ].join(":")
        )
        .join("|");

      if (signature === lastItemsSignatureRef.current) {
        return;
      }
      lastItemsSignatureRef.current = signature;

      const rawValues = getReceiveFormValues("items");
      const currentValues = Array.isArray(rawValues) ? rawValues : [];
      const validEntries = currentValues
        .filter((v): v is NonNullable<typeof v> => Boolean(v && typeof v === "object" && v.product_uid))
        .map((v) => [v.product_uid, v] as const);
      const currentMap = new Map(validEntries);

      resetReceiveForm({
        items: items.map((item) => {
          const draft = currentMap.get(item.product_uid);
          const isPending = item.status === null || item.status === undefined;

          const qtyDiterima =
            isPending && draft && draft.kuantitas_diterima !== undefined
              ? draft.kuantitas_diterima
              : (item.kuantitas_diterima ?? item.kuantitas);

          const keterangan =
            isPending && draft && draft.keterangan !== undefined
              ? draft.keterangan
              : (item.keterangan || "");

          const qtySent = Number(item.kuantitas || 0);
          const qtyReceived = Number(qtyDiterima);
          const kelebihan = Math.max(0, qtyReceived - qtySent);
          const kekurangan = Math.max(0, qtySent - qtyReceived);

          const qtyKoreksi =
            isPending && draft && draft.kuantitas_koreksi !== undefined
              ? draft.kuantitas_koreksi
              : (item.kuantitas_koreksi ?? (kelebihan > 0 ? kelebihan : null));

          const qtyReturn =
            isPending && draft && draft.kuantitas_return !== undefined
              ? draft.kuantitas_return
              : (item.kuantitas_return ?? (kekurangan > 0 ? kekurangan : 0));

          return {
            product_uid: item.product_uid,
            status: item.status || null,
            jenis_selisih: item.jenis_selisih || null,
            kuantitas_diterima: qtyDiterima,
            kuantitas_return: qtyReturn,
            kuantitas_koreksi: qtyKoreksi,
            jenis_validasi: item.jenis_validasi || null,
            keterangan: keterangan,
          };
        }),
      });
    }
  }, [items, getReceiveFormValues, resetReceiveForm]);

  const handleReceiveItemSubmit = async (
    item: StockTransferItem,
    payload: {
      status: typeof TRANSFER_SHIPMENT_STATUS.RECEIVED | typeof TRANSFER_SHIPMENT_STATUS.REJECTED;
      kuantitas_diterima: number;
      jenis_selisih?: typeof JENIS_SELISIH.SALAH_INPUT | typeof JENIS_SELISIH.RUSAK | typeof JENIS_SELISIH.HILANG;
      keterangan?: string;
    }
  ): Promise<boolean> => {
    setProcessingItemUid(item.uid);
    try {
      if (uid.startsWith("mock-")) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        setMockItems((prev) => {
          const current = prev || MOCK_INCOMING_STOCK_TRANSFER.items;
          return current.map((it) => {
            if (it.uid === item.uid) {
              return {
                ...it,
                status: payload.status,
                kuantitas_diterima: payload.kuantitas_diterima,
                jenis_selisih: payload.jenis_selisih,
                keterangan: payload.keterangan,
              };
            }
            return it;
          });
        });
        toast.success(`Item "${item.product?.nama || "produk"}" berhasil diproses.`);
        return true;
      }
      await receive.mutateAsync({
        uid,
        itemUid: item.uid,
        payload,
      });
      toast.success(`Item "${item.product?.nama || "produk"}" berhasil diproses.`);
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memproses item";
      toast.error(`Gagal memproses item: ${message}`);
      return false;
    } finally {
      setProcessingItemUid(null);
    }
  };

  const handleValidateItem = async (
    item: StockTransferItem,
    payload: { jenis: "retur" | "koreksi"; kuantitas_return?: number; setujui?: boolean }
  ) => {
    setValidatingItemUid(item.uid);
    try {
      if (uid.startsWith("mock-")) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        setMockItems((prev) => {
          const current =
            prev ||
            (uid === MOCK_VALIDATION_STOCK_TRANSFER_UID
              ? MOCK_VALIDATION_STOCK_TRANSFER.items
              : MOCK_INCOMING_STOCK_TRANSFER.items);
          return current.map((it) => {
            if (it.uid === item.uid) {
              return {
                ...it,
                jenis_validasi: payload.jenis,
                validated_at: new Date().toISOString(),
                kuantitas_return: payload.kuantitas_return ?? it.kuantitas_return,
                status: payload.setujui === false ? "rejected" : "received",
              };
            }
            return it;
          });
        });
        toast.success(`Validasi item ${item.product?.nama || "berhasil"}.`);
        return;
      }
      await validate.mutateAsync({ uid, itemUid: item.uid, payload });
      toast.success(`Validasi item ${item.product?.nama || "berhasil"}.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memvalidasi item";
      toast.error(`Gagal memvalidasi item: ${message}`);
    } finally {
      setValidatingItemUid(null);
    }
  };

  const handleFinalizeConfirm = () => {
    finalize.mutate(uid, {
      onSuccess: () => {
        toast.success("Transfer stok berhasil difinalisasi & dikirim!");
        setConfirmFinalizeOpen(false);
      },
      onError: (err) => toast.error(err.message || "Gagal mengirim transfer"),
    });
  };

  const handleCancelSubmit = () => {
    cancel.mutate(
      { uid, alasan: cancelReason.trim() || undefined },
      {
        onSuccess: () => {
          toast.success("Transfer stok telah dibatalkan.");
          setCancelModalOpen(false);
          setCancelReason("");
        },
        onError: (err) => toast.error(err.message || "Gagal membatalkan transfer"),
      }
    );
  };

  const handlePrint = () => {
    window.open(`/api/proxy${ENDPOINTS.INVENTORY.STOCK_TRANSFERS.PRINT_SURAT_JALAN(uid)}`, "_blank");
  };

  if (isLoading) {
    return (
      <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto pb-28 sm:pb-8 animate-pulse">
        {/* Header Bar Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-48 rounded-lg" />
                <Skeleton className="h-5 w-20 rounded-md" />
              </div>
              <Skeleton className="hidden sm:block h-3 w-64 rounded-md" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 sm:h-9 w-32 rounded-xl" />
            <Skeleton className="h-10 sm:h-9 w-36 rounded-xl" />
          </div>
        </div>

        {/* Stepper Bar Skeleton */}
        <div className="bg-white border border-slate-100 rounded-2xl p-3.5 sm:p-4 shadow-2xs">
          <div className="grid grid-cols-3 gap-2.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <Skeleton className="w-7 h-7 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-2.5 w-16 rounded-md" />
                  <Skeleton className="h-2 w-10 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Grid Content Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Left Column: Product Table Skeleton */}
          <div className="lg:col-span-8 bg-white border border-slate-100 rounded-2xl shadow-2xs p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-50">
              <Skeleton className="h-5 w-44 rounded-lg" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-40 rounded-md" />
                    <Skeleton className="h-2.5 w-24 rounded-md" />
                  </div>
                  <Skeleton className="h-7 w-16 rounded-lg" />
                  <Skeleton className="h-8 w-24 rounded-xl" />
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Metadata Cards Skeleton */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-2xs space-y-4">
              <Skeleton className="h-4 w-32 rounded-md" />
              <div className="space-y-3 pt-2">
                <div className="p-3 bg-slate-50 rounded-xl space-y-2">
                  <Skeleton className="h-2.5 w-20 rounded-md" />
                  <Skeleton className="h-4 w-36 rounded-md" />
                </div>
                <div className="p-3 bg-slate-50 rounded-xl space-y-2">
                  <Skeleton className="h-2.5 w-20 rounded-md" />
                  <Skeleton className="h-4 w-36 rounded-md" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !transfer) {
    return (
      <div className="p-12 text-center bg-white border border-slate-100 rounded-2xl shadow-2xs space-y-3 max-w-md mx-auto my-8">
        <IconAlertCircle size={36} className="mx-auto text-rose-400" />
        <h4 className="text-sm font-bold text-slate-800">Detail Transfer Tidak Ditemukan</h4>
        <Button
          onClick={() => router.push(ROUTES.ADMIN_STOCK_TRANSFERS)}
          variant="outline"
          className="h-8 text-xs cursor-pointer rounded-xl"
        >
          Kembali ke Daftar Transfer
        </Button>
      </div>
    );
  }

  const userRoles = session?.user?.roles || [];
  const userPermissions = session?.user?.permissions || [];
  const canManage =
    hasRole(userRoles, "admin") ||
    hasPermission(userRoles, userPermissions, "manage_stock_transfers");
  const canView = canManage || hasPermission(userRoles, userPermissions, "view_stock_transfers");

  if (!isMock && !canView) {
    return (
      <AccessDeniedState
        title="Akses Ditolak"
        description="Anda tidak memiliki izin untuk melihat detail transfer stok."
        requiredPermission="view_stock_transfers"
        showBackButton={true}
      />
    );
  }

  const isValidationTutorial = isTutorialRunning && uid === MOCK_VALIDATION_STOCK_TRANSFER_UID;
  const isReceiveTutorial = isTutorialRunning && uid === MOCK_INCOMING_STOCK_TRANSFER_UID;

  const isSource = isValidationTutorial ? true : isReceiveTutorial ? false : (activeStoreUid === transfer.store_uid_source);
  const isDest = isValidationTutorial ? false : isReceiveTutorial ? true : (activeStoreUid === transfer.store_uid_destination);

  const canFinalize = canManage && transfer.status === TRANSFER_STATUS.DRAFT && isSource;
  const canReceive = isReceiveTutorial ? true : (canManage && transfer.status === TRANSFER_STATUS.SENT && isDest);
  const canValidateTransfer = isValidationTutorial ? true : (canManage && transfer.status === TRANSFER_STATUS.MENUNGGU_VALIDASI && isSource);
  const canCancel =
    canManage &&
    (transfer.status === TRANSFER_STATUS.DRAFT || transfer.status === TRANSFER_STATUS.SENT) &&
    isSource;

  const hasDiscrepancies = transfer.items.some(
    (item) => item.kuantitas_diterima != null && item.kuantitas_diterima !== item.kuantitas
  );

  return (
    <FormProvider {...formMethods}>
      <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto pb-28 sm:pb-8">
        {/* Header Bar */}
        <div id="transfer-detail-header">
          <TransferDetailHeader
            transfer={transfer}
            canFinalize={canFinalize}
            canReceive={canReceive}
            canCancel={canCancel}
            hasDiscrepancies={hasDiscrepancies}
            onFinalize={() => setConfirmFinalizeOpen(true)}
            onCancelClick={() => setCancelModalOpen(true)}
            onPrint={handlePrint}
            onEdit={canManage && transfer.status === TRANSFER_STATUS.DRAFT && isSource ? () => router.push(`${ROUTES.ADMIN_STOCK_TRANSFERS}/${uid}/edit`) : undefined}
          />
        </div>

        {/* Visual Stepper Bar */}
        <div id="transfer-detail-stepper">
          <TransferDetailStepper status={transfer.status} />
        </div>

        {/* Main Grid Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Left Column: Interactive Product Table */}
          <div className="lg:col-span-8">
            <TransferDetailItemsTable
              items={items}
              canReceive={canReceive}
              onReceiveItemSubmit={handleReceiveItemSubmit}
              processingItemUid={processingItemUid}
              canValidateTransfer={canValidateTransfer}
              onValidateItem={handleValidateItem}
              validatingItemUid={validatingItemUid}
              isFetching={isFetching}
              tipeTransfer={transfer.tipe_transfer}
            />
          </div>

          {/* Right Column: Metadata & Route Cards */}
          <div id="transfer-detail-info-cards" className="lg:col-span-4">
            <TransferDetailInfoCards transfer={transfer} />
          </div>
        </div>

        {/* Confirmation Modal for Finalizing Transfer */}
        <ConfirmDialog
          open={confirmFinalizeOpen}
          onOpenChange={setConfirmFinalizeOpen}
          title="Konfirmasi Pengiriman Transfer"
          description="Apakah Anda yakin ingin menyelesaikan dan mengirim transfer ini? Stok akan otomatis dipotong dari toko pengirim."
          confirmText="Ya, Kirim Transfer"
          cancelText="Batal"
          variant="success"
          onConfirm={handleFinalizeConfirm}
          isLoading={finalize.isPending}
        />

        {/* Cancel Transfer Dialog */}
        <BaseDialog
          open={cancelModalOpen}
          onOpenChange={setCancelModalOpen}
          title={
            <div className="flex items-center gap-2 text-rose-600">
              <IconCircleX size={20} />
              <span>Batalkan Transfer Stok</span>
            </div>
          }
          className="max-w-md"
        >
          <div className="space-y-4 pt-2">
            <p className="text-xs text-slate-500 leading-relaxed">
              Apakah Anda yakin ingin membatalkan transfer stok ini? Aksi ini tidak dapat dibatalkan.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Alasan Pembatalan (Opsional)</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Misal: Salah pilih barang / batal dikirim..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 bg-white"
              />
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelModalOpen(false)}
                className="h-10 sm:h-9 w-full sm:w-auto text-xs rounded-xl"
              >
                Batal
              </Button>
              <AppButton
                type="button"
                onClick={handleCancelSubmit}
                isLoading={cancel.isPending}
                className="h-10 sm:h-9 w-full sm:w-auto text-xs rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
              >
                Ya, Batalkan Transfer
              </AppButton>
            </div>
          </div>
        </BaseDialog>
      </div>
    </FormProvider>
  );
}
