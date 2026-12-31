"use client";

import { Scrollable } from "@/components/ui/scrollable";
import { Skeleton } from "@/components/ui/skeleton";
import { formatToReadableDateTime } from "@/lib/date-utils";
import { IconClock, IconFileText } from "@tabler/icons-react";
import type { ActivityLog } from "../../api/stock-api";
import type { Opname } from "../../types";

interface OpnameDetailSidebarProps {
    opname: Opname;
    logs: ActivityLog[];
    isLogsLoading: boolean;
}

export function OpnameDetailSidebar({
    opname,
    logs,
    isLogsLoading,
}: OpnameDetailSidebarProps) {
    return (
        <div className="space-y-3.5">
            {/* Informasi & Catatan Card */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-2xs p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 pb-2 border-b border-slate-50">
                    <IconFileText size={15} className="text-emerald-600 shrink-0" />
                    <h3 className="text-xs font-bold text-slate-900">Informasi &amp; Catatan</h3>
                </div>

                <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between items-center gap-3">
                        <span className="text-slate-400 shrink-0">Tanggal Dibuat</span>
                        <span className="font-semibold text-slate-700 text-right">
                            {formatToReadableDateTime(opname.created_at)}
                        </span>
                    </div>
                    <div className="flex justify-between items-center gap-3">
                        <span className="text-slate-400 shrink-0">Dibuat Oleh</span>
                        <span className="font-semibold text-slate-700 text-right truncate">
                            {opname.user?.name || "System"}
                        </span>
                    </div>
                </div>

                <div className="pt-2 border-t border-slate-50 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Catatan
                    </span>
                    <p className="text-xs text-slate-600 italic bg-slate-50 border border-slate-100 rounded-xl px-2.5 py-2 leading-relaxed">
                        {opname.catatan || "Tidak ada catatan."}
                    </p>
                </div>
            </div>

            {/* Log Aktivitas Card */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-2xs p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-50">
                    <div className="flex items-center gap-1.5">
                        <IconClock size={15} className="text-emerald-600 shrink-0" />
                        <h3 className="text-xs font-bold text-slate-900">Log Aktivitas</h3>
                    </div>
                    {!isLogsLoading && logs.length > 0 && (
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full">
                            {logs.length}
                        </span>
                    )}
                </div>

                {isLogsLoading ? (
                    <div className="space-y-3 py-1 pl-2">
                        {Array.from({ length: 3 }).map((_, idx) => (
                            <div
                                key={idx}
                                className="relative flex gap-2.5 pb-3 last:pb-0 border-l border-slate-100 pl-3"
                            >
                                <div className="absolute -left-1 top-1.5 w-2 h-2 bg-slate-200 rounded-full" />
                                <div className="space-y-1 w-full">
                                    <Skeleton className="h-3 w-3/4" />
                                    <Skeleton className="h-2.5 w-1/2" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : logs.length === 0 ? (
                    <p className="text-center py-5 text-slate-400 text-xs">
                        Belum ada log aktivitas tercatat.
                    </p>
                ) : (
                    <Scrollable className="max-h-80">
                        <div className="space-y-3 pl-2 pr-2.5 py-1">
                            {logs.map((log) => (
                                <div
                                    key={log.uid}
                                    className="relative flex gap-2.5 pb-3 last:pb-0 border-l border-slate-100 pl-3"
                                >
                                    <div className="absolute -left-1 top-1 w-2 h-2 bg-emerald-500 rounded-full" />
                                    <div className="space-y-0.5 text-xs min-w-0">
                                        <p className="font-semibold text-slate-800 text-[11px] leading-tight">
                                            {log.description}
                                        </p>
                                        <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-400 font-mono">
                                            <span>{formatToReadableDateTime(log.created_at)}</span>
                                            <span>•</span>
                                            <span>{log.user?.name || "System"}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Scrollable>
                )}
            </div>
        </div>
    );
}
