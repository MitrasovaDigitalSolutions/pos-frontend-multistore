"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  IconArrowLeft,
  IconCircleX,
  IconTruckDelivery,
  IconPrinter,
  IconEdit,
} from "@tabler/icons-react";
import { ROUTES } from "@/constants/routes";
import { useAppRouter } from "@/hooks/use-app-router";
import { TRANSFER_STATUS, TRANSFER_STATUS_CLASSES, TRANSFER_STATUS_LABELS, TRANSFER_TYPE_BADGES } from "../../constants";
import type { StockTransfer } from "../../types";

interface TransferDetailHeaderProps {
  transfer: StockTransfer;
  canFinalize: boolean;
  canReceive: boolean;
  canCancel: boolean;
  hasDiscrepancies?: boolean;
  onFinalize: () => void;
  onCancelClick: () => void;
  onPrint?: () => void;
  onEdit?: () => void;
}

export function TransferDetailHeader({
  transfer,
  canFinalize,
  canCancel,
  onFinalize,
  onCancelClick,
  onPrint,
  onEdit,
}: TransferDetailHeaderProps) {
  const router = useAppRouter();
  const searchParams = useSearchParams();
  const fromMode = searchParams.get("from");

  const handleBack = () => {
    if (fromMode === "incoming") {
      router.push(ROUTES.ADMIN_STOCK_TRANSFERS_INCOMING);
    } else if (fromMode === "validations") {
      router.push(ROUTES.ADMIN_STOCK_TRANSFERS_VALIDATIONS);
    } else {
      router.push(ROUTES.ADMIN_STOCK_TRANSFERS);
    }
  };

  const showPrint = Boolean(onPrint && transfer.status === TRANSFER_STATUS.SENT);
  const showEdit = Boolean(onEdit && transfer.status === TRANSFER_STATUS.DRAFT);
  const hasActions = showPrint || showEdit || canFinalize || canCancel;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <Button
          type="button"
          onClick={handleBack}
          variant="outline"
          className="p-2 h-9 w-9 shrink-0 rounded-xl border-slate-200 text-slate-500 hover:text-slate-900 bg-white cursor-pointer"
        >
          <IconArrowLeft size={18} />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {transfer.nomor_transfer}
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge
                variant="outline"
                className={`text-[11px] px-2 py-0.5 font-bold border ${TRANSFER_STATUS_CLASSES[transfer.status]}`}
              >
                {TRANSFER_STATUS_LABELS[transfer.status] || transfer.status}
              </Badge>
              {transfer.tipe_transfer && TRANSFER_TYPE_BADGES[transfer.tipe_transfer] && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    TRANSFER_TYPE_BADGES[transfer.tipe_transfer].className
                  }`}
                >
                  {TRANSFER_TYPE_BADGES[transfer.tipe_transfer].label}
                </span>
              )}
            </div>
          </div>
          <p className="hidden sm:block text-xs text-slate-400 mt-0.5">
            Rincian mutasi stok produk antarcabang
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      {hasActions && (
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto shrink-0">
          {canFinalize && (
            <Button
              type="button"
              onClick={onFinalize}
              className="col-span-2 sm:col-span-1 w-full sm:w-auto h-10 sm:h-9 justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <IconTruckDelivery size={16} /> Kirim Transfer
            </Button>
          )}
          {showPrint && (
            <Button
              type="button"
              onClick={onPrint}
              variant="outline"
              className="h-10 sm:h-9 w-full sm:w-auto justify-center [&:only-child]:col-span-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer bg-white"
            >
              <IconPrinter size={16} /> Cetak Surat Jalan
            </Button>
          )}
          {showEdit && (
            <Button
              type="button"
              onClick={onEdit}
              variant="outline"
              className="h-10 sm:h-9 w-full sm:w-auto justify-center [&:only-child]:col-span-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 text-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer bg-white"
            >
              <IconEdit size={16} /> Edit Draft
            </Button>
          )}
          {canCancel && (
            <Button
              type="button"
              onClick={onCancelClick}
              variant="outline"
              className="h-10 sm:h-9 w-full sm:w-auto justify-center [&:only-child]:col-span-2 border-rose-200 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-rose-600 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer bg-white"
            >
              <IconCircleX size={16} /> Batalkan
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
