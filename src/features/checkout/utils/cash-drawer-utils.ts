import { formatToISO, parseToDate, todayStr } from "@/lib/date-utils";

export const CASH_DRAWER_OVERDUE_SHOWN_KEY = "cash_drawer_overdue_shown_uid";

/**
 * Returns true when an active cash drawer shift was opened on an earlier calendar day (WIB).
 */
export function isOverdueCashDrawerSession(
    openedAt?: string | null,
    todayIso: string = todayStr()
): boolean {
    if (!openedAt) return false;
    const parsed = parseToDate(openedAt);
    if (!parsed) return false;
    const openedDate = formatToISO(parsed);
    return Boolean(openedDate && openedDate < todayIso);
}
