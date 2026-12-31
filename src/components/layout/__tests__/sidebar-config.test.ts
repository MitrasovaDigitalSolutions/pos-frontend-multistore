import { describe, expect, it } from "vitest";
import {
    NAVIGATION_CONFIG,
    filterNavItems,
    getNavTitle,
    hasActiveChild,
    isNavItemActive,
    type NavItem,
} from "../sidebar-config";
import { ROUTES } from "@/constants/routes";

const ALL_ADDONS = [
    "purchasing",
    "debts",
    "expenses",
    "members",
    "stock_opname",
    "reports",
    "accounting",
    "consignment",
    "production",
    "assets",
    "multi_store",
];

function flattenLabels(items: NavItem[]): string[] {
    const out: string[] = [];
    for (const item of items) {
        out.push(item.label);
        if (item.children) out.push(...flattenLabels(item.children));
    }
    return out;
}

describe("sidebar-config", () => {
    describe("isNavItemActive disambiguation", () => {
        it("matches /admin and /checkout strictly", () => {
            expect(isNavItemActive({ label: "Dashboard", path: ROUTES.ADMIN }, "/admin")).toBe(true);
            expect(isNavItemActive({ label: "Dashboard", path: ROUTES.ADMIN }, "/admin/products")).toBe(false);
            expect(isNavItemActive({ label: "Kasir", path: ROUTES.CHECKOUT }, "/checkout")).toBe(true);
            expect(isNavItemActive({ label: "Kasir", path: ROUTES.CHECKOUT }, "/checkout/compounding")).toBe(false);
        });

        it("disambiguates expenses, assets, sales reports, and consignment sub-routes", () => {
            expect(
                isNavItemActive({ label: "Pengeluaran", path: ROUTES.ADMIN_EXPENSES }, "/admin/expenses/categories")
            ).toBe(false);
            expect(
                isNavItemActive({ label: "Pengeluaran", path: ROUTES.ADMIN_EXPENSES }, "/admin/expenses")
            ).toBe(true);

            expect(
                isNavItemActive({ label: "Aset", path: ROUTES.ADMIN_ASSETS }, "/admin/assets/categories")
            ).toBe(false);
            expect(
                isNavItemActive({ label: "Laporan Penjualan", path: ROUTES.ADMIN_REPORTS_SALES }, "/admin/reports/sales/by-category")
            ).toBe(false);
            expect(
                isNavItemActive({ label: "Konsinyasi", path: ROUTES.ADMIN_CONSIGNMENT }, "/admin/consignment/payment")
            ).toBe(false);
        });

        it("disambiguates request-transfer and stock-transfer routes including ?from= params", () => {
            expect(
                isNavItemActive(
                    { label: "Request", path: ROUTES.ADMIN_REQUEST_TRANSFERS },
                    ROUTES.ADMIN_REQUEST_TRANSFERS_INCOMING
                )
            ).toBe(false);
            expect(
                isNavItemActive(
                    { label: "Incoming", path: ROUTES.ADMIN_REQUEST_TRANSFERS_INCOMING },
                    `${ROUTES.ADMIN_REQUEST_TRANSFERS_INCOMING}/detail`
                )
            ).toBe(true);

            const fromIncoming = new URLSearchParams("from=incoming");
            const fromValidations = new URLSearchParams("from=validations");

            expect(
                isNavItemActive(
                    { label: "Keluar", path: ROUTES.ADMIN_STOCK_TRANSFERS },
                    `${ROUTES.ADMIN_STOCK_TRANSFERS}/tr-1`,
                    undefined,
                    fromIncoming
                )
            ).toBe(false);
            expect(
                isNavItemActive(
                    { label: "Masuk", path: ROUTES.ADMIN_STOCK_TRANSFERS_INCOMING },
                    `${ROUTES.ADMIN_STOCK_TRANSFERS}/tr-1`,
                    undefined,
                    fromIncoming
                )
            ).toBe(true);
            expect(
                isNavItemActive(
                    { label: "Validasi", path: ROUTES.ADMIN_STOCK_TRANSFERS_VALIDATIONS },
                    `${ROUTES.ADMIN_STOCK_TRANSFERS}/tr-1`,
                    undefined,
                    fromValidations
                )
            ).toBe(true);
        });

        it("groups all COA mapping pages under ADMIN_ACCOUNTING_COA and excludes tab=receiving from stock opname", () => {
            for (const route of [
                ROUTES.ADMIN_ACCOUNTING_COA,
                ROUTES.ADMIN_ACCOUNTING_COA_MAPPING,
                ROUTES.ADMIN_ACCOUNTING_COUNTERPART_MAPPING,
                ROUTES.ADMIN_ACCOUNTING_CATEGORY_MAPPING,
            ]) {
                expect(
                    isNavItemActive({ label: "COA", path: ROUTES.ADMIN_ACCOUNTING_COA }, route)
                ).toBe(true);
            }

            expect(
                isNavItemActive({ label: "Opname", path: ROUTES.ADMIN_STOCK }, ROUTES.ADMIN_STOCK, "receiving")
            ).toBe(false);
            expect(
                isNavItemActive({ label: "Opname", path: ROUTES.ADMIN_STOCK }, ROUTES.ADMIN_STOCK, "count")
            ).toBe(true);
        });
    });

    describe("hasActiveChild & getNavTitle", () => {
        it("detects nested active child recursively and resolves page titles", () => {
            const parent: NavItem = {
                label: "Inventori",
                children: [
                    { label: "Stok Opname", path: ROUTES.ADMIN_STOCK },
                    { label: "Kartu Stok", path: ROUTES.ADMIN_STOCK_LEDGER },
                ],
            };
            expect(hasActiveChild(parent, `${ROUTES.ADMIN_STOCK}/op-1/items`)).toBe(true);
            expect(hasActiveChild(parent, ROUTES.ADMIN_PRODUCTS)).toBe(false);

            expect(getNavTitle(ROUTES.ADMIN)).toBe("Dashboard");
            expect(
                getNavTitle(`${ROUTES.ADMIN_STOCK_TRANSFERS}/1`, undefined, new URLSearchParams("from=incoming"))
            ).toBe("Transfer Masuk");
            expect(
                getNavTitle(`${ROUTES.ADMIN_STOCK_TRANSFERS}/1`, undefined, new URLSearchParams("from=validations"))
            ).toBe("Validasi Transfer");
            expect(getNavTitle("/unknown-route")).toBe("Dashboard Admin");
        });
    });

    describe("filterNavItems matrix", () => {
        const allItems = NAVIGATION_CONFIG.flatMap((s) => s.items);

        it("shows Manufaktur, Konsinyasi, and Verifikasi Setoran for HQ admin confectionery", () => {
            const labels = flattenLabels(
                filterNavItems(allItems, ["admin"], [], ALL_ADDONS, true, () => true, "confectionery")
            );
            expect(labels).toContain("Manufaktur");
            expect(labels).toContain("Konsinyasi");
            expect(labels).toContain("Verifikasi Setoran");
            expect(labels).not.toContain("Setoran ke Pusat");
            expect(labels).not.toContain("Apotek & Farmasi");
        });

        it("shows Apotek & Farmasi and hides Konsinyasi/Manufaktur for pharmacy preset", () => {
            const labels = flattenLabels(
                filterNavItems(allItems, ["admin"], [], ALL_ADDONS, true, () => true, "pharmacy")
            );
            expect(labels).toContain("Apotek & Farmasi");
            expect(labels).not.toContain("Konsinyasi");
            expect(labels).not.toContain("Manufaktur");
        });

        it("flips storeScope items and enforces branchPolicy for branch stores", () => {
            const deniedLabels = flattenLabels(
                filterNavItems(allItems, ["admin"], [], ALL_ADDONS, false, () => false, "confectionery")
            );
            expect(deniedLabels).toContain("Setoran ke Pusat");
            expect(deniedLabels).not.toContain("Verifikasi Setoran");
            expect(deniedLabels).not.toContain("Pembelian");
            expect(deniedLabels).not.toContain("Stok Opname");

            const allowedLabels = flattenLabels(
                filterNavItems(allItems, ["admin"], [], ALL_ADDONS, false, () => true, "confectionery")
            );
            expect(allowedLabels).toContain("Pembelian");
            expect(allowedLabels).toContain("Stok Opname");
        });

        it("hides unsubscribed addons and restricts kasir role", () => {
            const noAccounting = flattenLabels(
                filterNavItems(
                    allItems,
                    ["admin"],
                    [],
                    ALL_ADDONS.filter((a) => a !== "accounting"),
                    true,
                    () => true,
                    "retail"
                )
            );
            expect(noAccounting).not.toContain("Akuntansi");
            expect(noAccounting).not.toContain("Bagan Akun (CoA)");

            const kasirLabels = flattenLabels(
                filterNavItems(allItems, ["kasir"], ["create_sales"], ALL_ADDONS, true, () => true, "retail")
            );
            expect(kasirLabels).toContain("Layar Kasir (POS)");
            expect(kasirLabels).not.toContain("Kelola User");
            expect(kasirLabels).not.toContain("Kelola Toko");
            expect(kasirLabels).not.toContain("Lisensi");
        });
    });
});
