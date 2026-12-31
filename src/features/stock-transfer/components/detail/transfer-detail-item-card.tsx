"use client";

import { FormInput } from "@/components/forms/form-input";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import { IconCheck, IconX } from "@tabler/icons-react";
import { JENIS_SELISIH, JENIS_SELISIH_LABELS } from "../../constants";
import type { StockTransferItem } from "../../types";
import type { ReceiveFormValues } from "./types";

interface TransferDetailItemCardProps {
  item: StockTransferItem;
  itemIndex: number;
  isFirst: boolean;
  canReceive: boolean;
  canValidateTransfer?: boolean;
  tipeTransfer?: string | null;
  processingItemUid?: string | null;
  validatingItemUid?: string | null;
  onOpenTerima: (item: StockTransferItem) => void;
  onOpenTolak: (item: StockTransferItem) => void;
  onOpenApproveValidation: (item: StockTransferItem) => void;
  onOpenRejectValidation: (item: StockTransferItem) => void;
  onOpenValidateItem: (item: StockTransferItem) => void;
  registerInputRef?: (uid: string, el: HTMLInputElement | null) => void;
  registerValidationInputRef?: (uid: string, el: HTMLInputElement | null) => void;
}

function getJenisSelisihBadgeVariant(js: string) {
  if (js === JENIS_SELISIH.RUSAK) return "danger" as const;
  if (js === JENIS_SELISIH.SALAH_INPUT) return "warning" as const;
  return "secondary" as const;
}

export function TransferDetailItemCard({
  item,
  itemIndex,
  isFirst,
  canReceive,
  canValidateTransfer,
  tipeTransfer,
  processingItemUid,
  validatingItemUid,
  onOpenTerima,
  onOpenTolak,
  onOpenApproveValidation,
  onOpenRejectValidation,
  onOpenValidateItem,
  registerInputRef,
  registerValidationInputRef,
}: TransferDetailItemCardProps) {
  const isKonsinyasi = tipeTransfer === "konsinyasi_internal";
  const isProcessing = processingItemUid === item.uid;
  const isValidating = validatingItemUid === item.uid;

  const isReceiveProcessed = item.status !== null && item.status !== undefined;
  const isRejected = item.status === "rejected";
  const qtySent = Number(item.kuantitas || 0);
  const qtyReceived = item.kuantitas_diterima;
  const hasStockSource =
    item.stok_sebelum_source != null || item.stok_sesudah_source != null;
  const hasStockDest =
    item.stok_sebelum_dest != null || item.stok_sesudah_dest != null;

  const pasok = Number(
    item.harga_pasok_pusat ?? item.harga_beli_cabang ?? item.harga_pasok ?? 0
  );
  const retail = Number(
    item.harga_jual_pusat ??
      item.harga_jual_cabang ??
      item.harga_jual ??
      item.product?.harga_jual ??
      0
  );
  const nominalKomisi =
    item.nominal_komisi !== undefined && item.nominal_komisi !== null
      ? Number(item.nominal_komisi)
      : Math.max(0, retail - pasok);

  const kelebihan = Number(qtyReceived || 0) - qtySent;
  const kekurangan = qtySent - Number(qtyReceived || 0);
  const hasDiscrepancyForValidation = kelebihan > 0 || kekurangan > 0;

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-3 space-y-2.5 shadow-2xs">
      {/* Header Row: Product Info + Sent/Status Badge */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-bold text-xs text-slate-900 leading-snug line-clamp-2">
            {item.product?.nama || "—"}
          </p>
          {(item.product?.barcode || item.product?.satuan) && (
            <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400">
              {item.product?.barcode && (
                <span className="font-mono">{item.product.barcode}</span>
              )}
              {item.product?.satuan && <span>({item.product.satuan})</span>}
            </div>
          )}
        </div>

        <div className="shrink-0 flex flex-col items-end gap-1">
          {canReceive && isReceiveProcessed ? (
            <Badge
              variant={isRejected ? "danger" : "success"}
              className="px-2 py-0.5 text-[11px] font-bold"
            >
              {isRejected ? "Ditolak" : `Diterima: ${qtyReceived} pcs`}
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className="px-2 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-700"
            >
              Dikirim: {qtySent} pcs
            </Badge>
          )}
        </div>
      </div>

      {/* Consignment Mini-Strip */}
      {isKonsinyasi && (
        <div className="bg-purple-50/40 border border-purple-100/80 rounded-lg p-2 grid grid-cols-3 gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold text-purple-600/80 block">
              Pasok
            </span>
            <span className="font-bold text-slate-800 font-mono truncate block">
              {formatRupiah(pasok)}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold text-purple-600/80 block">
              Retail
            </span>
            <span className="font-bold text-slate-800 font-mono truncate block">
              {retail > 0 ? formatRupiah(retail) : "Rp 0"}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <span className="text-[10px] font-semibold text-emerald-700/80 block">
              Komisi
            </span>
            <span className="font-bold text-emerald-700 font-mono truncate block">
              {retail === 0 && nominalKomisi === 0
                ? "—"
                : `+${formatRupiah(nominalKomisi)}`}
            </span>
          </div>
        </div>
      )}

      {/* Read-Only Mode Body */}
      {!canReceive && !canValidateTransfer && (
        <>
          {(qtyReceived != null || item.jenis_selisih) && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-slate-100">
              {qtyReceived != null &&
                (isRejected ? (
                  <Badge variant="danger" className="px-2 py-0.5 text-[11px] font-bold">
                    Ditolak
                  </Badge>
                ) : (
                  <Badge
                    variant={qtyReceived === qtySent ? "success" : "warning"}
                    className="px-2 py-0.5 text-[11px] font-bold"
                  >
                    Diterima: {qtyReceived} pcs
                  </Badge>
                ))}
              {item.jenis_validasi === "koreksi" && item.kuantitas_koreksi ? (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                  Koreksi {item.kuantitas_koreksi} pcs
                </span>
              ) : null}
              {item.jenis_selisih && (
                <Badge
                  variant={getJenisSelisihBadgeVariant(item.jenis_selisih)}
                  className="px-2 py-0.5 text-[11px] font-bold"
                >
                  {JENIS_SELISIH_LABELS[item.jenis_selisih] ||
                    item.jenis_selisih.replace("_", " ")}
                </Badge>
              )}
            </div>
          )}

          {(hasStockSource || hasStockDest) && (
            <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
              {hasStockSource && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/70 text-slate-600 font-medium">
                  Asal: {item.stok_sebelum_source ?? "—"} →{" "}
                  <strong className="text-rose-600">
                    {item.stok_sesudah_source ?? "—"}
                  </strong>
                </span>
              )}
              {hasStockDest && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/70 text-slate-600 font-medium">
                  Tujuan: {item.stok_sebelum_dest ?? "—"} →{" "}
                  <strong className="text-emerald-600">
                    {item.stok_sesudah_dest ?? "—"}
                  </strong>
                </span>
              )}
            </div>
          )}

          {item.keterangan && (
            <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 italic leading-relaxed">
              {item.keterangan}
            </p>
          )}
        </>
      )}

      {/* Receiving Mode Body */}
      {canReceive && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          {isReceiveProcessed ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500">
                  Dikirim: <strong className="text-slate-700">{qtySent} pcs</strong>
                </span>
                {item.jenis_selisih && (
                  <Badge
                    variant={getJenisSelisihBadgeVariant(item.jenis_selisih)}
                    className="px-2 py-0.5 text-[11px] font-bold"
                  >
                    {JENIS_SELISIH_LABELS[item.jenis_selisih] ||
                      item.jenis_selisih.replace("_", " ")}
                  </Badge>
                )}
              </div>
              {item.keterangan && (
                <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 italic leading-relaxed">
                  {item.keterangan}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4 space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                    Qty Terima
                  </label>
                  <FormNumberInput<ReceiveFormValues>
                    id={isFirst ? "transfer-receive-qty-0" : undefined}
                    inputRef={(el) => registerInputRef?.(item.uid, el)}
                    name={`items.${itemIndex}.kuantitas_diterima`}
                    min={0}
                    disabled={isProcessing}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        onOpenTerima(item);
                      }
                    }}
                    className="h-10 w-full text-xs text-center font-bold border-slate-200 bg-white rounded-xl"
                  />
                </div>
                <div className="col-span-8 space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                    Catatan Item
                  </label>
                  <FormInput<ReceiveFormValues>
                    name={`items.${itemIndex}.keterangan`}
                    placeholder="Catatan opsional..."
                    maxLength={500}
                    className="h-10 text-xs bg-white rounded-xl"
                    disabled={isProcessing}
                  />
                </div>
              </div>

              {isProcessing ? (
                <Skeleton className="h-10 w-full rounded-xl" />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    id={isFirst ? "transfer-btn-terima-0" : undefined}
                    onClick={() => onOpenTerima(item)}
                    disabled={isProcessing}
                    className="h-10 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <IconCheck size={15} className="stroke-[2.5]" />
                    <span>Terima</span>
                  </Button>
                  <Button
                    type="button"
                    id={isFirst ? "transfer-btn-tolak-0" : undefined}
                    onClick={() => onOpenTolak(item)}
                    disabled={isProcessing}
                    className="h-10 w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <IconX size={15} className="stroke-[2.5]" />
                    <span>Tolak</span>
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Validation Mode Body */}
      {canValidateTransfer && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge
              variant={qtyReceived === qtySent ? "success" : "warning"}
              className="px-2 py-0.5 text-[11px] font-bold"
            >
              Diterima: {qtyReceived != null ? `${qtyReceived} pcs` : "—"}
            </Badge>
            {item.jenis_selisih && (
              <Badge
                variant={getJenisSelisihBadgeVariant(item.jenis_selisih)}
                className="px-2 py-0.5 text-[11px] font-bold"
              >
                {JENIS_SELISIH_LABELS[item.jenis_selisih] ||
                  item.jenis_selisih.replace("_", " ")}
              </Badge>
            )}
          </div>

          {item.keterangan && (
            <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 italic leading-relaxed">
              {item.keterangan}
            </p>
          )}

          {item.validated_at ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <Badge variant="success" className="px-2 py-0.5 text-[11px] font-bold">
                Sudah Divalidasi
              </Badge>
              <span className="text-[11px] text-slate-600 font-bold capitalize">
                {item.jenis_validasi || (kelebihan > 0 ? "koreksi" : "retur")}:{" "}
                {(kelebihan > 0 ? item.kuantitas_koreksi : item.kuantitas_return) ?? 0}{" "}
                pcs
              </span>
            </div>
          ) : hasDiscrepancyForValidation ? (
            <>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                  {kelebihan > 0 ? "Qty Koreksi (Kelebihan)" : "Qty Retur (Selisih)"}
                </label>
                <FormNumberInput<ReceiveFormValues>
                  id={isFirst ? "transfer-validation-qty-0" : undefined}
                  inputRef={(el) => registerValidationInputRef?.(item.uid, el)}
                  name={
                    kelebihan > 0
                      ? `items.${itemIndex}.kuantitas_koreksi`
                      : `items.${itemIndex}.kuantitas_return`
                  }
                  min={0}
                  max={kelebihan > 0 ? kelebihan : kekurangan}
                  disabled={isValidating}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenValidateItem(item);
                    }
                  }}
                  className="h-10 w-full text-xs text-center font-bold border-slate-200 bg-white rounded-xl"
                />
              </div>

              {isValidating ? (
                <Skeleton className="h-10 w-full rounded-xl" />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    id={isFirst ? "transfer-btn-validate-approve-0" : undefined}
                    onClick={() => onOpenApproveValidation(item)}
                    disabled={isValidating}
                    className="h-10 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <IconCheck size={15} className="stroke-[2.5]" />
                    <span>{kelebihan > 0 ? "Setujui" : "Validasi"}</span>
                  </Button>
                  <Button
                    type="button"
                    id={isFirst ? "transfer-btn-validate-reject-0" : undefined}
                    onClick={() => onOpenRejectValidation(item)}
                    disabled={isValidating}
                    className="h-10 w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <IconX size={15} className="stroke-[2.5]" />
                    <span>Tolak</span>
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Badge variant="success" className="px-2 py-0.5 text-[11px] font-bold">
              Diterima Penuh
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
