import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toPlainRecord } from "../components/audit-inspector";

const { mockSession, mockUseActivityLogs } = vi.hoisted(() => ({
    mockSession: {
        data: {
            user: {
                uid: "u-ro",
                name: "Operator",
                roles: ["supervisor"],
                permissions: ["view_production"],
                store_uid: "store-1",
                stores: [{ uid: "store-1", nama: "HQ", is_central: true }],
            },
        },
        status: "authenticated" as const,
    },
    mockUseActivityLogs: vi.fn(() => ({
        data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } },
        isLoading: false,
        isFetching: false,
    })),
}));

vi.mock("next-auth/react", () => ({
    useSession: () => mockSession,
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/features/stock/api/stock-api", () => ({
    useActivityLogs: mockUseActivityLogs,
}));

vi.mock("../tutorial/components/audit-tutorial-controller", () => ({
    AuditTutorialController: () => null,
}));

import { AuditLogs } from "../audit";

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("Wave 6 — Audit Log Parser & RBAC Guard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("W6-B10: toPlainRecord safely parses JSON strings and rejects malformed/non-object values", () => {
        expect(toPlainRecord("{bad json")).toBeNull();
        expect(toPlainRecord(null)).toBeNull();
        expect(toPlainRecord([1, 2, 3])).toBeNull();
        expect(toPlainRecord('{"old":{"stok":1},"new":{"stok":2}}')).toEqual({
            old: { stok: 1 },
            new: { stok: 2 },
        });
    });

    it("W6-B7: AuditLogs denies access and disables queries without view_audit_logs", () => {
        render(<AuditLogs />, { wrapper });
        expect(screen.getByText(/Akses Ditolak/i)).toBeInTheDocument();
        expect(mockUseActivityLogs).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false })
        );
    });
});
