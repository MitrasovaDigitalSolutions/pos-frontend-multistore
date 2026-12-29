"use client";

import { Skeleton } from "@/components/ui/skeleton";

const SECTION_SKELETONS = [
    { key: "assets", borderClass: "border-t-emerald-500", footerClass: "bg-emerald-50/40 dark:bg-emerald-950/20", rows: 4 },
    { key: "liabilities", borderClass: "border-t-amber-500", footerClass: "bg-amber-50/40 dark:bg-amber-950/20", rows: 2 },
    { key: "equity", borderClass: "border-t-indigo-500", footerClass: "bg-indigo-50/40 dark:bg-indigo-950/20", rows: 2 },
];

export function BalanceSheetSkeleton() {
    return (
        <div className="space-y-2.5 sm:space-y-3 animate-pulse pb-16">
            {/* 1. Single-Row Header Title & Action Skeleton */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                    <Skeleton className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl shrink-0" />
                    <div className="space-y-1 min-w-0">
                        <Skeleton className="h-4 sm:h-5 w-36 sm:w-44 rounded-lg" />
                        <Skeleton className="h-2.5 w-64 rounded hidden sm:block" />
                    </div>
                </div>
                <Skeleton className="h-9 sm:h-8 w-16 sm:w-24 rounded-lg sm:rounded-xl shrink-0" />
            </div>

            {/* 2. Compact Filter Toolbar Skeleton */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl sm:rounded-2xl p-2 sm:px-3 sm:py-2 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div className="grid grid-cols-3 md:flex gap-1 bg-slate-100/90 dark:bg-slate-950 p-0.5 rounded-lg sm:rounded-xl w-full md:w-fit">
                    <Skeleton className="h-[34px] sm:h-[30px] md:w-20 rounded-md sm:rounded-lg" />
                    <Skeleton className="h-[34px] sm:h-[30px] md:w-24 rounded-md sm:rounded-lg" />
                    <Skeleton className="h-[34px] sm:h-[30px] md:w-36 rounded-md sm:rounded-lg" />
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 w-full md:w-auto">
                    <Skeleton className="h-9 sm:h-8 flex-1 md:w-40 rounded-lg sm:rounded-xl" />
                    <Skeleton className="h-9 sm:h-8 w-11 rounded-lg sm:rounded-xl shrink-0" />
                    <Skeleton className="h-9 sm:h-8 w-16 sm:w-24 rounded-lg sm:rounded-xl shrink-0" />
                </div>
            </div>

            {/* 3. Balance Status Card Skeleton */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 shadow-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-3">
                    <div className="flex items-center justify-between lg:justify-start gap-2">
                        <div className="flex items-center gap-2">
                            <Skeleton className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg shrink-0" />
                            <div className="space-y-1">
                                <Skeleton className="h-3.5 w-40 rounded" />
                                <Skeleton className="h-2.5 w-56 rounded hidden sm:block" />
                            </div>
                        </div>
                        <Skeleton className="h-4 w-16 rounded-md shrink-0" />
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-slate-50/80 dark:bg-slate-950/50 rounded-lg p-2 border border-slate-100 dark:border-slate-800/80 lg:flex lg:items-center lg:gap-4 lg:bg-transparent lg:p-0 lg:border-0">
                        <div className="space-y-1 lg:text-right">
                            <Skeleton className="h-2.5 w-20 lg:ml-auto rounded" />
                            <Skeleton className="h-4 w-24 lg:ml-auto rounded" />
                        </div>
                        <Skeleton className="hidden lg:block w-px h-5" />
                        <div className="space-y-1 text-right border-l border-slate-200/70 dark:border-slate-800 pl-2 lg:border-l-0 lg:pl-0">
                            <Skeleton className="h-2.5 w-24 ml-auto rounded" />
                            <Skeleton className="h-4 w-24 ml-auto rounded" />
                        </div>
                    </div>
                </div>
            </div>

            {/* 4. Section Cards Stack Skeleton */}
            <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                {SECTION_SKELETONS.map((section) => (
                    <div
                        key={section.key}
                        className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 border-t-2 ${section.borderClass} rounded-xl shadow-xs overflow-hidden`}
                    >
                        {/* Section Header */}
                        <div className="px-3 py-2 sm:px-3.5 sm:py-1.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-950/30">
                            <div className="flex items-center gap-1.5">
                                <Skeleton className="w-4 h-4 rounded shrink-0" />
                                <Skeleton className="h-3 w-20 rounded" />
                                <Skeleton className="h-3.5 w-11 rounded-full" />
                            </div>
                            <Skeleton className="h-3.5 w-24 rounded" />
                        </div>

                        {/* Mobile Flat Divided Ledger Skeleton */}
                        <div className="block md:hidden">
                            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                {/* Group Header Row */}
                                <div className="px-3 py-2 bg-slate-50/90 dark:bg-slate-800/40 flex items-center gap-1.5">
                                    <Skeleton className="w-3.5 h-3.5 rounded shrink-0" />
                                    <Skeleton className="h-3 w-24 rounded" />
                                    <Skeleton className="h-2.5 w-10 rounded" />
                                </div>

                                {/* Leaf Rows */}
                                {Array.from({ length: section.rows }).map((_, idx) => (
                                    <div key={idx} className="py-2 pl-5 pr-3 space-y-1.5">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <Skeleton className="h-3.5 w-32 rounded" />
                                            <Skeleton className="h-3.5 w-20 rounded" />
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <Skeleton className="h-2.5 w-11 rounded" />
                                            <Skeleton className="h-2.5 w-28 rounded" />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Edge-to-edge Total Footer */}
                            <div className={`px-3 py-2 border-t flex items-center justify-between ${section.footerClass}`}>
                                <div className="space-y-1">
                                    <Skeleton className="h-2.5 w-20 rounded" />
                                    <Skeleton className="h-2.5 w-32 rounded" />
                                </div>
                                <Skeleton className="h-3.5 w-24 rounded" />
                            </div>
                        </div>

                        {/* Desktop Table Skeleton */}
                        <div className="hidden md:block">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/30 dark:bg-slate-950/20 border-b border-slate-100 dark:border-slate-800/80">
                                        <th className="py-1.5 px-3.5"><Skeleton className="h-2.5 w-28 rounded" /></th>
                                        <th className="py-1.5 px-3 text-right w-[110px]"><Skeleton className="h-2.5 w-12 ml-auto rounded" /></th>
                                        <th className="py-1.5 px-3 text-right w-[110px]"><Skeleton className="h-2.5 w-12 ml-auto rounded" /></th>
                                        <th className="py-1.5 px-3.5 text-right w-[130px]"><Skeleton className="h-2.5 w-16 ml-auto rounded" /></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100/60 dark:divide-slate-800/40">
                                    {Array.from({ length: section.rows }).map((_, idx) => (
                                        <tr key={idx}>
                                            <td className="py-2 px-3.5">
                                                <div className="flex items-center gap-2">
                                                    <Skeleton className="w-3.5 h-3.5 rounded shrink-0" />
                                                    <Skeleton className="h-3 w-12 rounded" />
                                                    <Skeleton className="h-3.5 w-40 rounded" />
                                                </div>
                                            </td>
                                            <td className="py-2 px-3 text-right">
                                                <Skeleton className="h-3 w-20 ml-auto rounded" />
                                            </td>
                                            <td className="py-2 px-3 text-right">
                                                <Skeleton className="h-3 w-20 ml-auto rounded" />
                                            </td>
                                            <td className="py-2 px-3.5 text-right">
                                                <Skeleton className="h-3.5 w-24 ml-auto rounded" />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className={`border-t ${section.footerClass}`}>
                                        <td className="py-1.5 px-3.5"><Skeleton className="h-3 w-24 rounded" /></td>
                                        <td className="py-1.5 px-3 text-right"><Skeleton className="h-3 w-20 ml-auto rounded" /></td>
                                        <td className="py-1.5 px-3 text-right"><Skeleton className="h-3 w-20 ml-auto rounded" /></td>
                                        <td className="py-1.5 px-3.5 text-right"><Skeleton className="h-3.5 w-24 ml-auto rounded" /></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
