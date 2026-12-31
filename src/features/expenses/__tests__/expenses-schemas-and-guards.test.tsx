import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expenseCategorySchema, expenseSchema } from "../schemas/expense-schema";

const { mockSession } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-op",
                name: "Operator Produksi",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "Toko Pusat", is_central: true }],
            },
        },
        status: "authenticated" as const,
    },
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-app-router", () => ({
    useAppRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/features/cash/api/cash-api", () => ({
    useCashAccounts: () => ({ data: [], isLoading: false, isFetching: false }),
    useDeleteCashAccount: () => ({ mutate: vi.fn(), isPending: false }),
    useDebitCashAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCreditCashAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useTransferCashAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCreateCashAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateCashAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCashFlow: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
    useAccountCashFlow: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
}));

vi.mock("@/features/cash/hooks/use-cash-mapping", () => ({
    useCashMapping: () => ({
        isSettingsFetching: false,
        isAccountMapped: () => false,
        getAccountMapping: () => null,
        mappedAccountsCount: 0,
    }),
}));

vi.mock("../api/expenses-api", () => ({
    useExpenseCategories: () => ({ data: [], isLoading: false, isFetching: false }),
    useExpenses: () => ({ data: { data: [] }, isLoading: false, isFetching: false }),
    useUpcomingExpenses: () => ({ data: [], isLoading: false }),
    useCreateExpense: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateExpense: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteExpense: () => ({ mutate: vi.fn(), isPending: false }),
    useCreateExpenseCategory: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateExpenseCategory: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteExpenseCategory: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/features/accounting/api/coa-api", () => ({
    useFlatChartOfAccounts: () => ({ data: [] }),
}));

import { Expenses } from "../expenses";
import { ExpenseCategories } from "../expense-categories";
import { CashAccountsDashboard } from "@/features/cash/components/cash-accounts-dashboard";

function createWrapper() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    };
}

describe("Wave 5 — Expenses Schemas & Cash/Expense Permission Guards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W5-B3: expenseCategorySchema trims nama and requires due day when recurring", () => {
        expect(
            expenseCategorySchema.safeParse({ nama: "   ", is_recurring: false }).success,
        ).toBe(false);

        const missingDueDay = expenseCategorySchema.safeParse({
            nama: "Listrik",
            is_recurring: true,
            hari_jatuh_tempo: null,
        });
        expect(missingDueDay.success).toBe(false);
        if (!missingDueDay.success) {
            expect(missingDueDay.error.issues[0]?.path).toEqual(["hari_jatuh_tempo"]);
        }

        const outOfRange = expenseCategorySchema.safeParse({
            nama: "Listrik",
            is_recurring: true,
            hari_jatuh_tempo: 32,
        });
        expect(outOfRange.success).toBe(false);

        const ok = expenseCategorySchema.parse({
            nama: "  Listrik  ",
            is_recurring: true,
            hari_jatuh_tempo: "10",
        });
        expect(ok.nama).toBe("Listrik");
        expect(ok.hari_jatuh_tempo).toBe(10);
    });

    it("W5-B3: expenseSchema coerces numeric string amount and rejects < 1", () => {
        expect(
            expenseSchema.safeParse({
                expense_category_uid: "cat-1",
                cash_account_uid: "cash-1",
                amount: "0",
                tanggal: "2026-12-30",
            }).success,
        ).toBe(false);

        const ok = expenseSchema.parse({
            expense_category_uid: "cat-1",
            cash_account_uid: "cash-1",
            amount: "150000",
            tanggal: "2026-12-30",
            nama: "",
        });
        expect(ok.amount).toBe(150000);
        expect(ok.nama).toBeNull();
    });

    it("W5-B3: Expenses and ExpenseCategories block unauthorized users", () => {
        const w = createWrapper();
        const { unmount } = render(<Expenses />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
        unmount();

        render(<ExpenseCategories />, { wrapper: w });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
    });

    it("W5-B2: CashAccountsDashboard blocks unauthorized users", () => {
        render(<CashAccountsDashboard />, { wrapper: createWrapper() });
        expect(screen.getByText("Akses Ditolak")).toBeInTheDocument();
    });
});
