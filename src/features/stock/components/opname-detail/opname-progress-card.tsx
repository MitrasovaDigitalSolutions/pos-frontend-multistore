"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { useOpnameProgress } from "../../api/stock-api";

interface OpnameProgressCardProps {
    uid: string;
}

export function OpnameProgressCard({ uid }: OpnameProgressCardProps) {
    const queryClient = useQueryClient();
    const { data: progressData } = useOpnameProgress(uid);

    useEffect(() => {
        if (progressData?.status === "completed" || progressData?.status === "failed") {
            queryClient.invalidateQueries({
                queryKey: queryKeys.inventory.opnames(),
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.inventory.opnameDetail(uid),
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.products.all,
            });
        }
    }, [progressData?.status, uid, queryClient]);

    const percentage = progressData?.progress ?? 0;
    const processed = progressData?.processed_items ?? 0;
    const total = progressData?.total_items ?? 0;
    const errMessage = progressData?.error_message;

    return (
        <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-3.5 space-y-2.5 text-xs transition-all duration-300 shadow-2xs">
            <div className="flex justify-between items-center font-bold text-blue-900">
                <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-600 animate-ping" />
                    Memproses Koreksi Stok...
                </span>
                <span className="font-mono text-xs">{percentage}%</span>
            </div>

            <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                <div
                    className="h-full bg-blue-600 transition-all duration-500 rounded-full"
                    style={{ width: `${percentage}%` }}
                />
            </div>

            <div className="flex justify-between items-center gap-2 flex-wrap text-[10px] text-blue-600 font-medium">
                <span>
                    Item diproses: {processed.toLocaleString("id-ID")} dari{" "}
                    {total.toLocaleString("id-ID")}
                </span>
                {errMessage && (
                    <span className="text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                        Error: {errMessage}
                    </span>
                )}
            </div>
        </div>
    );
}
