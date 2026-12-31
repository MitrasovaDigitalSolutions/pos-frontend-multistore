"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { FormNumberInput } from "@/components/forms/form-number-input";
import { Badge } from "@/components/ui/badge";
import { TruncatedText } from "@/components/ui/truncated-text";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import type { StockTransferItem } from "../../types";
import type { ReceiveFormValues } from "./types";
import { JENIS_SELISIH, JENIS_SELISIH_LABELS } from "../../constants";

interface UseTransferDetailItemsColumnsProps {
  items: StockTransferItem[];
  canReceive: boolean;
  canValidateTransfer?: boolean;
  tipeTransfer?: string | null;
  onReceiveItemSubmit?: (
    item: StockTransferItem,
    payload: {
      status: "received" | "rejected";
      kuantitas_diterima: number;
      jenis_selisih?: "salah_input" | "rusak" | "hilang";
      keterangan?: string;
    }
  ) => Promise<boolean | void>;
  processingItemUid?: string | null;
  onOpenTerimaItem?: (item: StockTransferItem) => void;
  registerInputRef?: (uid: string, el: HTMLInputElement | null) => void;
  onOpenValidateItem?: (item: StockTransferItem) => void;
  registerValidationInputRef?: (uid: string, el: HTMLInputElement | null) => void;
  onValidateItem?: (
    item: StockTransferItem,
    payload: { jenis: "retur" | "koreksi"; kuantitas_return?: number; setujui?: boolean }
  ) => void;
  validatingItemUid?: string | null;
}

function getJenisSelisihBadgeVariant(js: string) {
  if (js === JENIS_SELISIH.RUSAK) return "danger";
  if (js === JENIS_SELISIH.SALAH_INPUT) return "warning";
  return "secondary";
}

export function useTransferDetailItemsColumns({
  items,
  canReceive,
  canValidateTransfer,
  tipeTransfer,
  onOpenTerimaItem,
  registerInputRef,
  onOpenValidateItem,
  registerValidationInputRef,
  processingItemUid,
  validatingItemUid,
}: UseTransferDetailItemsColumnsProps) {
  return useMemo<ColumnDef<StockTransferItem>[]>(() => {
    const isKonsinyasi = tipeTransfer === "konsinyasi_internal";

    // Reusable consignment columns
    const consignmentColumns: ColumnDef<StockTransferItem>[] = [
      {
        id: "harga_pasok_pusat",
        header: "Harga Pasok",
        size: 130,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const pasok = Number(
            row.original.harga_pasok_pusat ??
              row.original.harga_beli_cabang ??
              row.original.harga_pasok ??
              0
          );
          const total = pasok * row.original.kuantitas;
          return (
            <div className="flex flex-col items-end">
              <span className="font-bold text-slate-800 text-xs font-mono">
                {formatRupiah(pasok)}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Sub: {formatRupiah(total)}
              </span>
            </div>
          );
        },
      },
      {
        id: "harga_jual_pusat",
        header: "Harga Retail",
        size: 130,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const retail = Number(
            row.original.harga_jual_pusat ??
              row.original.harga_jual_cabang ??
              row.original.harga_jual ??
              row.original.product?.harga_jual ??
              0
          );
          const total = retail * row.original.kuantitas;
          return (
            <div className="flex flex-col items-end">
              <span className="font-bold text-slate-800 text-xs font-mono">
                {retail > 0 ? formatRupiah(retail) : "Rp 0"}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                Sub: {formatRupiah(total)}
              </span>
            </div>
          );
        },
      },
      {
        id: "komisi_cabang",
        header: "Komisi Cabang",
        size: 135,
        meta: { headerClassName: "text-right", cellClassName: "text-right" },
        cell: ({ row }) => {
          const pasok = Number(
            row.original.harga_pasok_pusat ??
              row.original.harga_beli_cabang ??
              row.original.harga_pasok ??
              0
          );
          const retail = Number(
            row.original.harga_jual_pusat ??
              row.original.harga_jual_cabang ??
              row.original.harga_jual ??
              row.original.product?.harga_jual ??
              0
          );
          const nominalKomisi =
            row.original.nominal_komisi !== undefined && row.original.nominal_komisi !== null
              ? Number(row.original.nominal_komisi)
              : Math.max(0, retail - pasok);

          const margin =
            retail > 0
              ? Math.round((nominalKomisi / retail) * 100)
              : 0;

          if (retail === 0 && nominalKomisi === 0) {
            return <span className="text-slate-400 text-xs font-mono">—</span>;
          }

          const rateText =
            row.original.tipe_komisi === "percentage" && row.original.nilai_komisi !== null && row.original.nilai_komisi !== undefined
              ? `${Number(row.original.nilai_komisi)}%`
              : `${margin}%`;

          return (
            <div className="flex flex-col items-end">
              <span className="font-bold text-emerald-700 text-xs font-mono">
                +{formatRupiah(nominalKomisi)}
              </span>
              <span className="text-[10px] font-medium text-emerald-600/90 font-mono">
                {rateText} ({formatRupiah(nominalKomisi * row.original.kuantitas)})
              </span>
            </div>
          );
        },
      },
    ];

    const hasJenisSelisih = items.some((it) => Boolean(it.jenis_selisih));
    const hasKeterangan = items.some((it) => Boolean(it.keterangan));
    const hasReceivedData = items.some(
      (it) => it.kuantitas_diterima != null || it.status != null
    );
    const hasStockSource = items.some(
      (it) => it.stok_sebelum_source != null || it.stok_sesudah_source != null
    );
    const hasStockDest = items.some(
      (it) => it.stok_sebelum_dest != null || it.stok_sesudah_dest != null
    );

    if (canReceive) {
      return [
        {
          accessorKey: "product.nama",
          header: "Produk",
          size: 220,
          cell: ({ row }) => {
            const isProcessed =
              row.original.status !== null && row.original.status !== undefined;
            return (
              <div className="flex flex-col gap-0.5 max-w-[220px]">
                <TruncatedText
                  text={row.original.product?.nama || "—"}
                  className="font-bold text-slate-800 text-xs block"
                />
                <div className="flex items-center gap-2 flex-wrap text-[10px]">
                  {row.original.product?.barcode && (
                    <span className="font-mono text-slate-400">
                      {row.original.product.barcode}
                    </span>
                  )}
                  {row.original.product?.satuan && (
                    <span className="text-slate-400">
                      ({row.original.product.satuan})
                    </span>
                  )}
                </div>
                {isProcessed && row.original.keterangan && (
                  <TruncatedText
                    text={`Catatan: ${row.original.keterangan}`}
                    className="text-[10px] text-slate-500 italic block"
                  />
                )}
              </div>
            );
          },
        },
        ...(isKonsinyasi ? consignmentColumns : []),
        {
          accessorKey: "kuantitas",
          header: "Dikirim",
          size: 108,
          meta: { headerClassName: "text-center", cellClassName: "text-center font-bold text-slate-900" },
          cell: ({ row }) => (
            <Badge variant="secondary" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap bg-slate-100 text-slate-700">
              {row.original.kuantitas} pcs
            </Badge>
          ),
        },
        {
          id: "input_kuantitas_diterima",
          header: "Qty Diterima",
          size: 120,
          meta: { headerClassName: "text-center", cellClassName: "text-center" },
          cell: ({ row }) => {
            if (row.original.status !== null && row.original.status !== undefined) {
              const qRec = row.original.kuantitas_diterima;
              const isRejected = row.original.status === "rejected";
              return (
                <Badge variant={isRejected ? "danger" : "success"} className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                  {isRejected ? "Ditolak" : `${qRec} pcs`}
                </Badge>
              );
            }

            const idx = items.findIndex((it) => it.uid === row.original.uid);
            const targetIdx = idx >= 0 ? idx : row.index;

            return (
              <FormNumberInput<ReceiveFormValues>
                id={targetIdx === 0 ? "transfer-receive-qty-0" : undefined}
                inputRef={(el) => registerInputRef?.(row.original.uid, el)}
                name={`items.${targetIdx}.kuantitas_diterima`}
                min={0}
                disabled={processingItemUid === row.original.uid}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onOpenTerimaItem?.(row.original);
                  }
                }}
                className="h-8 w-20 text-xs text-center font-bold mx-auto border-slate-200 bg-white"
              />
            );
          },
        },
        ...(hasJenisSelisih
          ? [
              {
                id: "jenis_selisih",
                header: "Alasan Selisih",
                size: 136,
                meta: { headerClassName: "text-center", cellClassName: "text-center" },
                cell: ({ row }) => {
                  const js = row.original.jenis_selisih;
                  if (!js) return <span className="text-slate-400 text-xs">—</span>;
                  return (
                    <Badge variant={getJenisSelisihBadgeVariant(js)} className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                      {JENIS_SELISIH_LABELS[js] || js.replace("_", " ")}
                    </Badge>
                  );
                },
              } as ColumnDef<StockTransferItem>,
            ]
          : []),
      ];
    }

    if (canValidateTransfer) {
      return [
        {
          accessorKey: "product.nama",
          header: "Produk",
          size: 200,
          cell: ({ row }) => (
            <div className="flex flex-col gap-0.5 max-w-[200px]">
              <TruncatedText
                text={row.original.product?.nama || "—"}
                className="font-bold text-slate-800 text-xs block"
              />
              <div className="flex items-center gap-2 flex-wrap text-[10px]">
                {row.original.product?.barcode && (
                  <span className="font-mono text-slate-400">
                    {row.original.product.barcode}
                  </span>
                )}
                {row.original.product?.satuan && (
                  <span className="text-slate-400">
                    ({row.original.product.satuan})
                  </span>
                )}
              </div>
            </div>
          ),
        },
        ...(isKonsinyasi ? consignmentColumns : []),
        {
          id: "input_kuantitas_return",
          header: "Retur / Kelebihan",
          size: 136,
          meta: { headerClassName: "text-center", cellClassName: "text-center" },
          cell: ({ row }) => {
            const qtySent = Number(row.original.kuantitas);
            const qtyReceived = Number(row.original.kuantitas_diterima || 0);

            if (row.original.validated_at) {
              const qty = row.original.jenis_validasi === "koreksi"
                ? row.original.kuantitas_koreksi
                : row.original.kuantitas_return;
              const type = row.original.jenis_validasi === "koreksi" ? "Koreksi" : "Retur";
              return (
                <Badge variant="success" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                  {type}: {qty ?? 0} pcs
                </Badge>
              );
            }

            if (qtyReceived > qtySent) {
              const kelebihan = qtyReceived - qtySent;
              const idx = items.findIndex((it) => it.uid === row.original.uid);
              const targetIdx = idx >= 0 ? idx : row.index;

              return (
                <FormNumberInput<ReceiveFormValues>
                  id={row.index === 0 ? "transfer-validation-qty-0" : undefined}
                  inputRef={(el) => registerValidationInputRef?.(row.original.uid, el)}
                  name={`items.${targetIdx}.kuantitas_koreksi`}
                  min={0}
                  max={kelebihan}
                  disabled={validatingItemUid === row.original.uid}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenValidateItem?.(row.original);
                    }
                  }}
                  className="h-8 w-20 text-xs text-center font-bold mx-auto border-slate-200 bg-white"
                />
              );
            }

            const diff = qtySent - qtyReceived;
            if (diff <= 0) {
              return <span className="text-slate-400 text-xs">—</span>;
            }

            const idx = items.findIndex((it) => it.uid === row.original.uid);
            const targetIdx = idx >= 0 ? idx : row.index;

            return (
              <FormNumberInput<ReceiveFormValues>
                id={row.index === 0 ? "transfer-validation-qty-0" : undefined}
                inputRef={(el) => registerValidationInputRef?.(row.original.uid, el)}
                name={`items.${targetIdx}.kuantitas_return`}
                min={0}
                max={diff}
                disabled={validatingItemUid === row.original.uid}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenValidateItem?.(row.original);
                  }
                }}
                className="h-8 w-20 text-xs text-center font-bold mx-auto border-slate-200 bg-white"
              />
            );
          },
        },
        {
          accessorKey: "kuantitas",
          header: "Dikirim",
          size: 108,
          meta: { headerClassName: "text-center", cellClassName: "text-center font-bold text-slate-900" },
          cell: ({ row }) => (
            <Badge variant="secondary" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap bg-slate-100 text-slate-700">
              {row.original.kuantitas} pcs
            </Badge>
          ),
        },
        {
          accessorKey: "kuantitas_diterima",
          header: "Diterima",
          size: 108,
          meta: { headerClassName: "text-center", cellClassName: "text-center font-bold text-slate-900" },
          cell: ({ row }) => {
            const val = row.original.kuantitas_diterima;
            return (
              <Badge variant="secondary" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap bg-slate-100 text-slate-700">
                {val != null ? val : "—"} pcs
              </Badge>
            );
          },
        },
        {
          id: "jenis_selisih",
          header: "Alasan Selisih",
          size: 136,
          meta: { headerClassName: "text-center", cellClassName: "text-center" },
          cell: ({ row }) => {
            const js = row.original.jenis_selisih;
            if (!js) return <span className="text-slate-400 text-xs">—</span>;
            return (
              <Badge variant={getJenisSelisihBadgeVariant(js)} className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                {JENIS_SELISIH_LABELS[js] || js.replace("_", " ")}
              </Badge>
            );
          },
        },
        {
          accessorKey: "keterangan",
          header: "Catatan Item",
          size: 170,
          cell: ({ row }) => (
            <TruncatedText
              text={row.original.keterangan || "—"}
              className="text-xs text-slate-600 italic block max-w-[170px]"
            />
          ),
        },
      ];
    }

    // Read-only mode columns
    return [
      {
        accessorKey: "product.nama",
        header: "Produk",
        size: 220,
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5 max-w-[220px]">
            <TruncatedText
              text={row.original.product?.nama || "—"}
              className="font-bold text-slate-800 text-xs block"
            />
            <div className="flex items-center gap-2 flex-wrap text-[10px]">
              {row.original.product?.barcode && (
                <span className="font-mono text-slate-400">
                  {row.original.product.barcode}
                </span>
              )}
              {row.original.product?.satuan && (
                <span className="text-slate-400">
                  ({row.original.product.satuan})
                </span>
              )}
            </div>
          </div>
        ),
      },
      ...(isKonsinyasi ? consignmentColumns : []),
      {
        accessorKey: "kuantitas",
        header: "Dikirim",
        size: 108,
        meta: { headerClassName: "text-center", cellClassName: "text-center font-bold text-slate-900" },
        cell: ({ row }) => (
          <Badge variant="secondary" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap bg-slate-100 text-slate-700">
            {row.original.kuantitas} pcs
          </Badge>
        ),
      },
      ...(hasReceivedData
        ? [
            {
              id: "kuantitas_diterima",
              header: "Diterima",
              size: 112,
              meta: { headerClassName: "text-center", cellClassName: "text-center font-bold" },
              cell: ({ row }) => {
                const qRec = row.original.kuantitas_diterima;
                const qSent = row.original.kuantitas;
                if (qRec == null) return <span className="text-slate-400 text-xs">—</span>;
                const status = row.original.status;
                const isRejected = status === "rejected";

                if (isRejected) {
                  return (
                    <Badge variant="danger" className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                      Ditolak
                    </Badge>
                  );
                }

                const isMatch = qRec === qSent;
                return (
                  <div className="flex flex-col items-center gap-1">
                    <Badge variant={isMatch ? "success" : "warning"} className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                      {qRec} pcs
                    </Badge>
                    {row.original.jenis_validasi === "koreksi" && row.original.kuantitas_koreksi ? (
                      <span className="text-[10px] font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap">
                        Koreksi {row.original.kuantitas_koreksi} pcs
                      </span>
                    ) : null}
                  </div>
                );
              },
            } as ColumnDef<StockTransferItem>,
          ]
        : []),
      ...(hasJenisSelisih
        ? [
            {
              id: "jenis_selisih",
              header: "Alasan Selisih",
              size: 136,
              meta: { headerClassName: "text-center", cellClassName: "text-center" },
              cell: ({ row }) => {
                const js = row.original.jenis_selisih;
                if (!js) return <span className="text-slate-400 text-xs">—</span>;
                return (
                  <Badge variant={getJenisSelisihBadgeVariant(js)} className="px-2 py-0.5 text-xs font-bold whitespace-nowrap">
                    {JENIS_SELISIH_LABELS[js] || js.replace("_", " ")}
                  </Badge>
                );
              },
            } as ColumnDef<StockTransferItem>,
          ]
        : []),
      ...(hasKeterangan
        ? [
            {
              accessorKey: "keterangan",
              header: "Catatan Item",
              size: 170,
              cell: ({ row }) => (
                <TruncatedText
                  text={row.original.keterangan || "—"}
                  className="text-xs text-slate-600 italic block max-w-[170px]"
                />
              ),
            } as ColumnDef<StockTransferItem>,
          ]
        : []),
      ...(hasStockSource
        ? [
            {
              id: "stok_source",
              header: "Dampak Stok (Asal)",
              size: 148,
              meta: { headerClassName: "text-center", cellClassName: "text-center text-xs whitespace-nowrap" },
              cell: ({ row }) => {
                const s1 = row.original.stok_sebelum_source;
                const s2 = row.original.stok_sesudah_source;
                if (s1 == null && s2 == null) return <span className="text-slate-400">—</span>;
                return (
                  <span className="font-medium text-slate-700 whitespace-nowrap">
                    {s1 ?? "—"} ➔ <span className="font-bold text-rose-600">{s2 ?? "—"}</span>
                  </span>
                );
              },
            } as ColumnDef<StockTransferItem>,
          ]
        : []),
      ...(hasStockDest
        ? [
            {
              id: "stok_dest",
              header: "Dampak Stok (Tujuan)",
              size: 148,
              meta: { headerClassName: "text-center", cellClassName: "text-center text-xs whitespace-nowrap" },
              cell: ({ row }) => {
                const s1 = row.original.stok_sebelum_dest;
                const s2 = row.original.stok_sesudah_dest;
                if (s1 == null && s2 == null) return <span className="text-slate-400">—</span>;
                return (
                  <span className="font-medium text-slate-700 whitespace-nowrap">
                    {s1 ?? "—"} ➔ <span className="font-bold text-emerald-600">{s2 ?? "—"}</span>
                  </span>
                );
              },
            } as ColumnDef<StockTransferItem>,
          ]
        : []),
    ];
  }, [
    items,
    canReceive,
    canValidateTransfer,
    tipeTransfer,
    onOpenTerimaItem,
    registerInputRef,
    onOpenValidateItem,
    registerValidationInputRef,
    processingItemUid,
    validatingItemUid,
  ]);
}
