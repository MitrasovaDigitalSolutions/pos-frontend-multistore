"use client";

import React from "react";
import { IconAlertTriangle, IconCheck, IconCircleX } from "@tabler/icons-react";
import { TRANSFER_STATUS } from "../../constants";
import type { StockTransfer } from "../../types";

interface TransferDetailStepperProps {
  status: StockTransfer["status"];
}

export function TransferDetailStepper({ status }: TransferDetailStepperProps) {
  const isCancelled = status === TRANSFER_STATUS.CANCELLED;
  const isFinished =
    status === TRANSFER_STATUS.FINISHED || status === TRANSFER_STATUS.FINISH;
  const stepIndex =
    status === TRANSFER_STATUS.DRAFT
      ? 1
      : status === TRANSFER_STATUS.SENT
      ? 2
      : status === TRANSFER_STATUS.MENUNGGU_VALIDASI || isFinished
      ? 3
      : 0;

  if (isCancelled) {
    return (
      <div className="p-3 sm:p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 flex items-center gap-3">
        <IconCircleX size={20} className="text-rose-600 shrink-0" />
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-rose-900">Transfer Stok Dibatalkan</h4>
          <p className="text-[11px] text-rose-700">Transaksi pengiriman stok ini telah dibatalkan.</p>
        </div>
      </div>
    );
  }

  if (status === TRANSFER_STATUS.REJECTED) {
    return (
      <div className="p-3 sm:p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 flex items-center gap-3">
        <IconCircleX size={20} className="text-rose-600 shrink-0" />
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-rose-900">Transfer Stok Ditolak</h4>
          <p className="text-[11px] text-rose-700">Pengiriman transfer stok ini telah ditolak oleh toko tujuan.</p>
        </div>
      </div>
    );
  }

  if (status === TRANSFER_STATUS.MENUNGGU_VALIDASI) {
    return (
      <div className="p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 flex items-center gap-3">
        <IconAlertTriangle size={20} className="text-amber-600 shrink-0" />
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-amber-900">Menunggu Validasi Transfer</h4>
          <p className="text-[11px] text-amber-700">
            Toko asal harus memvalidasi selisih penerimaan: retur (barang dikembalikan) atau koreksi (kelebihan terima).
          </p>
        </div>
      </div>
    );
  }

  const steps = [
    {
      number: 1,
      mobileLabel: "Draft",
      desktopLabel: "Draft Disiapkan",
      subtitle: "Toko Pengirim",
      activeClass: "bg-emerald-50/60 border-emerald-200 text-emerald-800",
      badgeClass: "bg-emerald-600 text-white",
    },
    {
      number: 2,
      mobileLabel: "Dikirim",
      desktopLabel: "Dalam Pengiriman",
      subtitle: "Stok Dipotong",
      activeClass: "bg-blue-50/60 border-blue-200 text-blue-800",
      badgeClass: "bg-blue-600 text-white",
    },
    {
      number: 3,
      mobileLabel: "Selesai",
      desktopLabel: "Diterima & Selesai",
      subtitle: "Stok Ditambahkan",
      activeClass: isFinished
        ? "bg-emerald-50/60 border-emerald-200 text-emerald-800"
        : "bg-blue-50/60 border-blue-200 text-blue-800",
      badgeClass: isFinished ? "bg-emerald-600 text-white" : "bg-blue-600 text-white",
    },
  ];

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-3.5 sm:p-4 shadow-2xs">
      {/* Mobile: Horizontal Connected Milestone Stepper */}
      <div className="sm:hidden">
        <div className="flex items-center px-5">
          {steps.map((step, idx) => {
            const isCompleted = stepIndex > step.number || (step.number === 3 && isFinished);
            const isActive = stepIndex >= step.number;
            return (
              <React.Fragment key={step.number}>
                <div
                  className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center font-bold text-xs transition-colors ${
                    isActive ? step.badgeClass : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {isCompleted ? <IconCheck size={14} className="stroke-[3]" /> : step.number}
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 mx-2 rounded-full transition-colors ${
                      stepIndex > step.number ? "bg-emerald-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
        <div className="grid grid-cols-3 text-center mt-2 gap-1">
          {steps.map((step) => {
            const isCurrent = stepIndex === step.number;
            const isActive = stepIndex >= step.number;
            return (
              <div key={step.number} className="min-w-0">
                <span
                  className={`text-xs block truncate ${
                    isActive ? "font-bold text-slate-900" : "font-medium text-slate-400"
                  }`}
                >
                  {step.mobileLabel}
                </span>
                {isCurrent && (
                  <span className="text-[10px] text-slate-500 block truncate">
                    {step.subtitle}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tablet & Desktop: 3 Horizontal Step Cards */}
      <div className="hidden sm:grid sm:grid-cols-3 gap-2.5">
        {steps.map((step) => {
          const isCompleted = stepIndex > step.number || (step.number === 3 && isFinished);
          const isActive = stepIndex >= step.number;
          return (
            <div
              key={step.number}
              className={`flex items-center gap-3 p-2.5 rounded-xl border min-w-0 ${
                isActive ? step.activeClass : "bg-slate-50 border-slate-100 text-slate-400"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center font-bold text-xs ${
                  isActive ? step.badgeClass : "bg-slate-200 text-slate-600"
                }`}
              >
                {isCompleted ? <IconCheck size={14} className="stroke-[3]" /> : step.number}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold truncate">{step.desktopLabel}</span>
                <span className="text-[10px] opacity-75 truncate">{step.subtitle}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
