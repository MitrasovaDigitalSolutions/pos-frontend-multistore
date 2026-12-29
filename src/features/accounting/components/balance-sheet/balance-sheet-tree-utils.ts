import type { BalanceSheetItem } from "@/features/accounting/types";
import { formatRupiah } from "@/hooks/use-format-rupiah";

export function getAllLeafItems(items: BalanceSheetItem[]): BalanceSheetItem[] {
    const leaves: BalanceSheetItem[] = [];
    const traverse = (list: BalanceSheetItem[]) => {
        for (const item of list) {
            const kids = item.children || item.children_recursive;
            if (kids && kids.length > 0) {
                traverse(kids);
            } else {
                leaves.push(item);
            }
        }
    };
    traverse(items);
    return leaves;
}

export function countAllAccounts(items: BalanceSheetItem[]): number {
    let count = 0;
    const traverse = (list: BalanceSheetItem[]) => {
        for (const item of list) {
            count++;
            const kids = item.children || item.children_recursive;
            if (kids && kids.length > 0) {
                traverse(kids);
            }
        }
    };
    traverse(items);
    return count;
}

export function getItemSubtotal(item: BalanceSheetItem): { debit: number; credit: number; amount: number } {
    const kids = item.children || item.children_recursive;
    if (!kids || kids.length === 0) {
        return {
            debit: item.debit || 0,
            credit: item.credit || 0,
            amount: item.amount || 0,
        };
    }
    let d = item.debit || 0;
    let c = item.credit || 0;
    let a = item.amount || 0;
    for (const kid of kids) {
        const sub = getItemSubtotal(kid);
        d += sub.debit;
        c += sub.credit;
        a += sub.amount;
    }
    return { debit: d, credit: c, amount: a };
}

// Tentukan Level CoA (1 = Induk Utama, 2 = Sub-Induk/Kategori, 3 = Detail/Transaksi/Riil)
export function getCoaLevel(item: BalanceSheetItem, depth: number): number {
    if (typeof item.level === "number" && item.level > 0) {
        return item.level;
    }
    const kids = item.children || item.children_recursive;
    const hasKids = Array.isArray(kids) && kids.length > 0;
    if (item.kode) {
        const clean = item.kode.trim();
        if (/^[1-9]-?0000$/.test(clean)) return 1;
        if (/^[1-9]-?[1-9]000$/.test(clean) && (hasKids || item.is_parent)) return 2;
        return 3;
    }
    // Synthetic leaf accounts (e.g. SHU Tahun Berjalan)
    if (!item.kode) return 3;
    return depth + 1;
}

export function isLevel3Account(item: BalanceSheetItem, depth: number): boolean {
    return getCoaLevel(item, depth) >= 3;
}

export function formatLedgerAmount(n: number): string {
    return n ? formatRupiah(n) : "Rp 0";
}

export interface ResolvedBalanceSheetItemValues {
    kids: BalanceSheetItem[] | undefined;
    hasKids: boolean;
    hasDetail: boolean;
    isParent: boolean;
    isLevel3: boolean;
    subtotal: { debit: number; credit: number; amount: number };
    displayAmount: number;
    displayDebit: number;
    displayCredit: number;
    isZeroAccount: boolean;
}

export function resolveItemValues(
    item: BalanceSheetItem,
    depth: number
): ResolvedBalanceSheetItemValues {
    const kids = item.children || item.children_recursive;
    const hasKids = Array.isArray(kids) && kids.length > 0;
    const hasDetail = Array.isArray(item.detail) && item.detail.length > 0;
    const isParent = Boolean(item.is_parent || hasKids);
    const isLevel3 = isLevel3Account(item, depth);

    const subtotal = getItemSubtotal(item);
    const displayAmount = hasKids && item.amount === 0 ? subtotal.amount : item.amount;
    const displayDebit =
        hasKids && (item.debit || 0) === 0 && subtotal.debit !== 0 ? subtotal.debit : item.debit || 0;
    const displayCredit =
        hasKids && (item.credit || 0) === 0 && subtotal.credit !== 0 ? subtotal.credit : item.credit || 0;
    const isZeroAccount = displayAmount === 0 && displayDebit === 0 && displayCredit === 0;

    return {
        kids,
        hasKids,
        hasDetail,
        isParent,
        isLevel3,
        subtotal,
        displayAmount,
        displayDebit,
        displayCredit,
        isZeroAccount,
    };
}
