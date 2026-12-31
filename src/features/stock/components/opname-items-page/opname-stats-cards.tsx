"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { OpnameSelisihFilter } from "@/stores/opname-items-store";
import {
  IconCheck,
  IconClipboard,
  IconPlus,
  IconMinus,
} from "@tabler/icons-react";

interface OpnameStatsCardsProps {
  totalCount: number;
  matchCount: number;
  positiveCount: number;
  negativeCount: number;
  isLoading?: boolean;
  activeFilter?: OpnameSelisihFilter;
  onFilterChange?: (filter: OpnameSelisihFilter) => void;
}

export function OpnameStatsCards({
  totalCount,
  matchCount,
  positiveCount,
  negativeCount,
  isLoading = false,
  activeFilter = "all",
  onFilterChange,
}: OpnameStatsCardsProps) {
  const isInteractive = Boolean(onFilterChange);

  const cards: {
    key: OpnameSelisihFilter;
    label: string;
    count: number;
    valueClass: string;
    unitClass: string;
    iconBgClass: string;
    activeClass: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "all",
      label: "Total Dihitung",
      count: totalCount,
      valueClass: "text-slate-900",
      unitClass: "text-slate-400",
      iconBgClass: "bg-slate-50 text-slate-500",
      activeClass: "ring-2 ring-slate-400/40 border-slate-300",
      icon: <IconClipboard size={14} />,
    },
    {
      key: "match",
      label: "Sesuai Sistem",
      count: matchCount,
      valueClass: "text-emerald-600",
      unitClass: "text-emerald-600/70",
      iconBgClass: "bg-emerald-50 text-emerald-600",
      activeClass: "ring-2 ring-emerald-500/40 border-emerald-300",
      icon: <IconCheck size={14} />,
    },
    {
      key: "plus",
      label: "Selisih Lebih (+)",
      count: positiveCount,
      valueClass: "text-blue-600",
      unitClass: "text-blue-600/70",
      iconBgClass: "bg-blue-50 text-blue-600",
      activeClass: "ring-2 ring-blue-500/40 border-blue-300",
      icon: <IconPlus size={14} />,
    },
    {
      key: "minus",
      label: "Selisih Kurang (-)",
      count: negativeCount,
      valueClass: "text-rose-600",
      unitClass: "text-rose-600/70",
      iconBgClass: "bg-rose-50 text-rose-600",
      activeClass: "ring-2 ring-rose-500/40 border-rose-300",
      icon: <IconMinus size={14} />,
    },
  ];

  return (
    <div id="opname-stats-cards" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {cards.map((card) => {
        const isActive = isInteractive && activeFilter === card.key;
        const inner = (
          <>
            <div className="min-w-0 text-left">
              <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block truncate">
                {card.label}
              </span>
              {isLoading ? (
                <Skeleton className="h-4.5 w-14 mt-1 rounded-md" />
              ) : (
                <p className={cn("text-xs sm:text-sm font-bold mt-0.5", card.valueClass)}>
                  {card.count.toLocaleString("id-ID")}{" "}
                  <span className={cn("text-[9.5px] font-medium", card.unitClass)}>
                    item
                  </span>
                </p>
              )}
            </div>
            <div className={cn("p-1.5 rounded-lg shrink-0", card.iconBgClass)}>
              {card.icon}
            </div>
          </>
        );

        const baseClass = cn(
          "bg-white border border-slate-100 rounded-xl p-2 sm:p-2.5 shadow-2xs flex items-center justify-between w-full transition-all",
          isInteractive && "cursor-pointer hover:border-slate-200 hover:bg-slate-50/40 active:scale-[0.99]",
          isActive && card.activeClass
        );

        if (isInteractive) {
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                const nextFilter =
                  card.key === "all"
                    ? "all"
                    : activeFilter === card.key
                      ? "all"
                      : card.key;
                onFilterChange?.(nextFilter);
              }}
              aria-pressed={isActive}
              className={baseClass}
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={card.key} className={baseClass}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
