"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TruncatedText } from "@/components/ui/truncated-text";
import { formatToReadableDateTime } from "@/lib/date-utils";
import { formatRupiah } from "@/hooks/use-format-rupiah";
import {
  IconBuildingStore,
  IconCalendar,
  IconNotes,
  IconTag,
  IconUser,
} from "@tabler/icons-react";
import type { StockTransfer } from "../../types";

interface TransferDetailInfoCardsProps {
  transfer: StockTransfer;
}

export function TransferDetailInfoCards({ transfer }: TransferDetailInfoCardsProps) {
  const isKonsinyasi = transfer.tipe_transfer === "konsinyasi_internal";

  const totalNilaiPasok = isKonsinyasi
    ? (transfer.items || []).reduce((sum, item) => {
        const pasok = Number(
          item.harga_pasok_pusat ?? item.harga_beli_cabang ?? item.harga_pasok ?? 0
        );
        return sum + pasok * item.kuantitas;
      }, 0)
    : 0;

  const totalNilaiRetail = isKonsinyasi
    ? (transfer.items || []).reduce((sum, item) => {
        const retail = Number(
          item.harga_jual_pusat ??
            item.harga_jual_cabang ??
            item.harga_jual ??
            item.product?.harga_jual ??
            0
        );
        return sum + retail * item.kuantitas;
      }, 0)
    : 0;

  const totalKomisi = isKonsinyasi
    ? (transfer.items || []).reduce((sum, item) => {
        if (item.nominal_komisi !== undefined && item.nominal_komisi !== null) {
          return sum + Number(item.nominal_komisi) * item.kuantitas;
        }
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
        return sum + Math.max(0, retail - pasok) * item.kuantitas;
      }, 0)
    : 0;

  const marginPercent =
    totalNilaiRetail > 0 ? Math.round((totalKomisi / totalNilaiRetail) * 100) : 0;
  const totalQty = (transfer.items || []).reduce((sum, item) => sum + item.kuantitas, 0);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Store Route Card */}
      <Card className="border-slate-100 shadow-2xs rounded-2xl bg-white gap-0 py-0 overflow-hidden">
        <CardHeader className="px-4 py-3 border-b border-slate-50 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <IconBuildingStore size={16} className="text-emerald-600 shrink-0" />
            <span>Rute Toko</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 text-xs">
          <div className="relative pl-5 space-y-4">
            {/* Vertical dashed route line */}
            <span
              aria-hidden="true"
              className="absolute left-[5px] top-2 bottom-6 border-l-2 border-dashed border-slate-200"
            />

            {/* Toko Asal */}
            <div className="relative min-w-0">
              <span
                aria-hidden="true"
                className="absolute -left-5 top-1.5 w-3 h-3 rounded-full bg-slate-300 ring-2 ring-white"
              />
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
                  Toko Asal (Pengirim)
                </span>
                {transfer.source_store?.is_central !== undefined && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-1.5 py-0.5 rounded shrink-0">
                    {transfer.source_store.is_central ? "Gudang Pusat" : "Cabang"}
                  </span>
                )}
              </div>
              <TruncatedText
                text={transfer.source_store?.nama || "—"}
                className="font-bold text-slate-900 text-sm block"
              />
              {transfer.source_store?.alamat && (
                <TruncatedText
                  text={transfer.source_store.alamat}
                  className="text-[11px] text-slate-500 block mt-0.5"
                />
              )}
              {transfer.source_user && (
                <span className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 min-w-0">
                  <IconUser size={12} className="shrink-0" />
                  <span className="truncate">
                    Disiapkan: {transfer.source_user.name}
                    {transfer.source_user.username ? ` (@${transfer.source_user.username})` : ""}
                  </span>
                </span>
              )}
            </div>

            {/* Toko Tujuan */}
            <div className="relative min-w-0 pt-3 border-t border-slate-50">
              <span
                aria-hidden="true"
                className="absolute -left-5 top-4.5 w-3 h-3 rounded-full bg-emerald-600 ring-2 ring-emerald-100"
              />
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
                  Toko Tujuan (Penerima)
                </span>
                {transfer.destination_store?.is_central !== undefined && (
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200/60 px-1.5 py-0.5 rounded shrink-0">
                    {transfer.destination_store.is_central ? "Gudang Pusat" : "Cabang"}
                  </span>
                )}
              </div>
              <TruncatedText
                text={transfer.destination_store?.nama || "—"}
                className="font-bold text-emerald-700 text-sm block"
              />
              {transfer.destination_store?.alamat && (
                <TruncatedText
                  text={transfer.destination_store.alamat}
                  className="text-[11px] text-slate-500 block mt-0.5"
                />
              )}
              {transfer.destination_user ? (
                <span className="text-[11px] text-slate-400 mt-1 flex items-center gap-1 min-w-0">
                  <IconUser size={12} className="shrink-0" />
                  <span className="truncate">Diterima: {transfer.destination_user.name}</span>
                </span>
              ) : (
                <span className="text-[11px] text-slate-400 italic block mt-1">
                  Menunggu penerimaan di cabang
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Consignment Financial Card */}
      {isKonsinyasi && (
        <Card className="border-purple-100 shadow-2xs rounded-2xl bg-gradient-to-br from-purple-50/40 to-white gap-0 py-0 overflow-hidden">
          <CardHeader className="px-4 py-3 border-b border-purple-50">
            <CardTitle className="text-xs font-bold text-purple-900 uppercase tracking-wider flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <IconTag size={16} className="text-purple-600 shrink-0" />
                <span className="truncate">Skema Konsinyasi</span>
              </span>
              <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-bold shrink-0">
                Off-Book
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5 text-xs">
            <div className="flex justify-between items-center gap-3 text-slate-600">
              <span className="shrink-0">Wajib Setor Pokok:</span>
              <span className="font-bold text-purple-950 font-mono text-sm text-right">
                {formatRupiah(totalNilaiPasok)}
              </span>
            </div>
            <div className="flex justify-between items-center gap-3 text-slate-600">
              <span className="shrink-0">Estimasi Retail:</span>
              <span className="font-semibold text-slate-700 font-mono text-right">
                {formatRupiah(totalNilaiRetail)}
              </span>
            </div>
            <div className="border-t border-purple-100/80 pt-2.5 flex justify-between items-center gap-3 text-slate-700">
              <div className="min-w-0">
                <span className="font-semibold text-emerald-700 block">Estimasi Komisi:</span>
                <span className="text-[10px] text-slate-400">
                  Margin {marginPercent}% ({totalQty} pcs)
                </span>
              </div>
              <span className="font-bold text-emerald-700 font-mono text-sm text-right shrink-0">
                +{formatRupiah(totalKomisi)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timestamps & Info Card */}
      <Card className="border-slate-100 shadow-2xs rounded-2xl bg-white gap-0 py-0 overflow-hidden">
        <CardHeader className="px-4 py-3 border-b border-slate-50">
          <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <IconCalendar size={16} className="text-emerald-600 shrink-0" />
            <span>Waktu & Catatan</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-2.5 text-xs">
          <div className="flex justify-between items-center gap-3 text-slate-600">
            <span className="shrink-0">Tanggal Kirim</span>
            <span className="font-semibold text-slate-800 text-right">
              {transfer.tanggal_kirim
                ? formatToReadableDateTime(transfer.tanggal_kirim)
                : "—"}
            </span>
          </div>
          <div className="flex justify-between items-center gap-3 text-slate-600">
            <span className="shrink-0">Tanggal Terima</span>
            <span className="font-semibold text-slate-800 text-right">
              {transfer.tanggal_terima
                ? formatToReadableDateTime(transfer.tanggal_terima)
                : "—"}
            </span>
          </div>

          {transfer.catatan && (
            <div className="pt-2.5 border-t border-slate-50 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <IconNotes size={12} className="shrink-0" /> Catatan Pengiriman
              </span>
              <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 leading-relaxed">
                {transfer.catatan}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
