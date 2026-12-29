import { BalanceSheetReport } from "@/features/accounting/components/balance-sheet";

export default function BalanceSheetPage() {
    return (
        <div className="flex-1 pt-1 sm:pt-3 space-y-3">
            <BalanceSheetReport />
        </div>
    );
}
