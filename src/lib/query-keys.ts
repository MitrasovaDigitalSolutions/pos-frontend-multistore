// ─── React Query Key Factory ────────────────────────────────────────────────
// Centralized query keys for cache management and invalidation.

export const queryKeys = {
    // Stores
    stores: {
        all: ["stores"] as const,
        list: () => [...queryKeys.stores.all, "list"] as const,
        detail: (uid: string) => [...queryKeys.stores.all, "detail", uid] as const,
    },

    // Products
    products: {
        all: ["products"] as const,
        list: () => [...queryKeys.products.all, "list"] as const,
        detail: (uid: string) =>
            [...queryKeys.products.all, "detail", uid] as const,
    },

    productStores: {
        all: ["productStores"] as const,
        list: (productUid: string) => ["productStores", productUid] as const,
    },

    productCatalog: {
        all: ["productCatalog"] as const,
        list: () => [...queryKeys.productCatalog.all, "list"] as const,
    },

    // Users
    users: {
        all: ["users"] as const,
        list: () => [...queryKeys.users.all, "list"] as const,
    },

    // Roles & Permissions
    roles: {
        all: ["roles"] as const,
        list: () => [...queryKeys.roles.all, "list"] as const,
    },

    permissions: {
        all: ["permissions"] as const,
        list: () => [...queryKeys.permissions.all, "list"] as const,
    },

    // Dashboard / Reports
    dashboard: {
        all: ["dashboard"] as const,
        summary: () => [...queryKeys.dashboard.all, "summary"] as const,
    },

    reports: {
        all: ["reports"] as const,
        daily: (date: string) =>
            [...queryKeys.reports.all, "daily", date] as const,
        jasaVsProduct: (from?: string, to?: string) =>
            [...queryKeys.reports.all, "jasaVsProduct", from, to] as const,
        labaRugi: (from: string, to: string, interval: string) =>
            [...queryKeys.reports.all, "labaRugi", from, to, interval] as const,
        pengeluaran: (from: string, to: string) =>
            [...queryKeys.reports.all, "pengeluaran", from, to] as const,
        pembelian: (from: string, to: string, includeItems: boolean, includePayments: boolean) =>
            [...queryKeys.reports.all, "pembelian", from, to, includeItems, includePayments] as const,
        penjualan: (
            from: string,
            to: string,
            includeItems: boolean,
            includePayments: boolean,
            page: number,
            perPage: number,
            sortOrder: "asc" | "desc"
        ) =>
            [
                ...queryKeys.reports.all,
                "penjualan",
                from,
                to,
                includeItems,
                includePayments,
                page,
                perPage,
                sortOrder,
            ] as const,
        salesByCategory: (from: string, to: string, categoryIds?: string[]) =>
            [...queryKeys.reports.all, "salesByCategory", from, to, categoryIds] as const,
        centralOverview: (from: string, to: string, storeUids?: string[]) =>
            [...queryKeys.reports.all, "centralOverview", from, to, storeUids] as const,
        centralStores: (from: string, to: string, storeUids?: string[]) =>
            [...queryKeys.reports.all, "centralStores", from, to, storeUids] as const,
        centralSalesTrend: (from: string, to: string, interval: string, byStore: boolean, storeUids?: string[]) =>
            [...queryKeys.reports.all, "centralSalesTrend", from, to, interval, byStore, storeUids] as const,
        centralInventory: (storeUids?: string[]) =>
            [...queryKeys.reports.all, "centralInventory", storeUids] as const,
    },

    // Suppliers
    suppliers: {
        all: ["suppliers"] as const,
    },

    // Categories
    categories: {
        all: ["categories"] as const,
    },

    // Parent Categories (Accounting Category Mapping)
    parentCategories: {
        all: ["parent-categories"] as const,
        list: (params?: unknown) => [...queryKeys.parentCategories.all, "list", params] as const,
        detail: (uid: string) => [...queryKeys.parentCategories.all, "detail", uid] as const,
    },

    // Brands
    brands: {
        all: ["brands"] as const,
    },

    // Inventory
    inventory: {
        all: ["inventory"] as const,
        stockTransfers: () => [...queryKeys.inventory.all, "transfers"] as const,
        stockTransferDetail: (uid: string) => [...queryKeys.inventory.all, "transfer", uid] as const,
        movements: () => [...queryKeys.inventory.all, "movements"] as const,
        receivings: () => [...queryKeys.inventory.all, "receivings"] as const,
        opnames: () => [...queryKeys.inventory.all, "opnames"] as const,
        opnameDetail: (uid: string) =>
            [...queryKeys.inventory.all, "opname", uid] as const,
    },

    // Purchase
    purchase: {
        all: ["purchase"] as const,
        receivings: () => [...queryKeys.purchase.all, "receivings"] as const,
        receivingDetail: (uid: string) =>
            [...queryKeys.purchase.all, "receiving", uid] as const,
        orders: () => [...queryKeys.purchase.all, "orders"] as const,
        orderDetail: (uid: string) =>
            [...queryKeys.purchase.all, "order", uid] as const,
        orderItems: (uid: string) =>
            [...queryKeys.purchase.all, "order", uid, "items"] as const,
        outstanding: () =>
            [...queryKeys.purchase.all, "orders", "outstanding"] as const,
        orderReceivings: (uid: string) =>
            [...queryKeys.purchase.all, "order", uid, "receivings"] as const,
        payments: () => [...queryKeys.purchase.all, "payments"] as const,
        paymentDetail: (uid: string) =>
            [...queryKeys.purchase.all, "payment", uid] as const,
        returns: () => [...queryKeys.purchase.all, "returns"] as const,
        returnDetail: (uid: string) =>
            [...queryKeys.purchase.all, "return", uid] as const,
    },

    cashAccounts: {
        all: ["cash-accounts"] as const,
        detail: (uid: string) => ["cash-accounts", "detail", uid] as const,
        cashFlow: (filters?: unknown) => ["cash-accounts", "cash-flow", filters] as const,
        accountCashFlow: (uid: string, filters?: unknown) => ["cash-accounts", uid, "cash-flow", filters] as const,
    },

    // Transactions (checkout)
    transactions: {
        all: ["transactions"] as const,
        onHold: () => [...queryKeys.transactions.all, "on-hold"] as const,
        detail: (uid: string | string) =>
            [...queryKeys.transactions.all, "detail", uid] as const,
    },

    // Activity Logs
    activityLogs: {
        all: ["activity-logs"] as const,
        list: () => [...queryKeys.activityLogs.all, "list"] as const,
    },

    // Members
    members: {
        all: ["members"] as const,
        list: () => [...queryKeys.members.all, "list"] as const,
    },

    // Expenses
    expenses: {
        all: ["expenses"] as const,
        list: () => [...queryKeys.expenses.all, "list"] as const,
        categories: () => [...queryKeys.expenses.all, "categories"] as const,
        upcoming: () => [...queryKeys.expenses.all, "upcoming"] as const,
    },

    // Chart of Accounts (COA)
    chartOfAccounts: {
        all: ["chart-of-accounts"] as const,
        tree: () => [...queryKeys.chartOfAccounts.all, "tree"] as const,
        flat: (params?: unknown) => [...queryKeys.chartOfAccounts.all, "flat", params] as const,
        byType: (type: string) => [...queryKeys.chartOfAccounts.all, "type", type] as const,
        detail: (uid: string) => [...queryKeys.chartOfAccounts.all, "detail", uid] as const,
    },

    // Manual Journals
    manualJournals: {
        all: ["manual-journals"] as const,
        list: (params?: unknown) => [...queryKeys.manualJournals.all, "list", params] as const,
        detail: (uid: string) => [...queryKeys.manualJournals.all, "detail", uid] as const,
    },

    // COA Mappings
    coaMappings: {
        all: ["coa-mappings"] as const,
        list: () => [...queryKeys.coaMappings.all, "list"] as const,
    },

    // CoA Counterpart Mappings
    coaCounterpartMappings: {
        all: ["coa-counterpart-mappings"] as const,
        list: () => [...queryKeys.coaCounterpartMappings.all, "list"] as const,
        detail: (uid: string) => [...queryKeys.coaCounterpartMappings.all, "detail", uid] as const,
    },

    // Supplier Sales (katalog)
    supplierSales: {
        all: ["supplier-sales"] as const,
        detail: (uid: string) => [...queryKeys.supplierSales.all, "detail", uid] as const,
    },

    // Request Transfer (permintaan stok antar cabang)
    requestTransfers: {
        all: ["request-transfers"] as const,
        incoming: (params?: unknown) => [...queryKeys.requestTransfers.all, "incoming", params] as const,
        outgoing: (params?: unknown) => [...queryKeys.requestTransfers.all, "outgoing", params] as const,
        summary: (summaryUid: string) => [...queryKeys.requestTransfers.all, "summary", summaryUid] as const,
    },

    assetCategories: {
        all: ["asset-categories"] as const,
        list: () => [...queryKeys.assetCategories.all, "list"] as const,
        detail: (uid: string) => [...queryKeys.assetCategories.all, "detail", uid] as const,
    },
    assets: {
        all: ["assets"] as const,
        list: (params?: unknown) => [...queryKeys.assets.all, "list", params] as const,
        summary: () => [...queryKeys.assets.all, "summary"] as const,
        detail: (uid: string) => [...queryKeys.assets.all, "detail", uid] as const,
        penyusutan: (assetUid: string) => [...queryKeys.assets.all, "penyusutan", assetUid] as const,
    },
    productions: {
        all: ["productions"] as const,
        list: (params?: unknown) => [...queryKeys.productions.all, "list", params] as const,
        detail: (uid: string) => [...queryKeys.productions.all, "detail", uid] as const,
    },

    units: {
        all: ["units"] as const,
        list: (params?: unknown) => [...queryKeys.units.all, "list", params] as const,
        detail: (uid: string) => [...queryKeys.units.all, "detail", uid] as const,
    },

    bomComponentTypes: {
        all: ["bom-component-types"] as const,
        list: (params?: unknown) => [...queryKeys.bomComponentTypes.all, "list", params] as const,
        detail: (uid: string) => [...queryKeys.bomComponentTypes.all, "detail", uid] as const,
    },

    productBoms: {
        all: ["product-boms"] as const,
        detail: (productUid: string) => [...queryKeys.productBoms.all, "detail", productUid] as const,
    },

    // Price Recommendations (Multi-store isolated by storeUid)
    priceRecommendations: {
        all: ["price-recommendations"] as const,
        summary: (storeUid: string | null, params?: Record<string, unknown>) =>
            ["price-recommendations", "summary", storeUid, params ?? {}] as const,
        costMappings: (storeUid: string | null, params?: Record<string, unknown>) =>
            ["price-recommendations", "cost-mappings", storeUid, params ?? {}] as const,
        radar: (storeUid: string | null, params?: Record<string, unknown>) =>
            ["price-recommendations", "radar", storeUid, params ?? {}] as const,
        detail: (storeUid: string | null, productUid: string, params?: Record<string, unknown>) =>
            ["price-recommendations", "detail", storeUid, productUid, params ?? {}] as const,
        history: (storeUid: string | null, productUid: string, params?: Record<string, unknown>) =>
            ["price-recommendations", "history", storeUid, productUid, params ?? {}] as const,
        priceLogs: (storeUid: string | null, productUid: string, params?: Record<string, unknown>) =>
            ["price-recommendations", "price-logs", storeUid, productUid, params ?? {}] as const,
    },

    // Settings
    settings: {
        all: ["settings"] as const,
        list: () => [...queryKeys.settings.all, "list"] as const,
        detail: (key: string) => [...queryKeys.settings.all, "detail", key] as const,
    },

    // License
    license: {
        all: ["license"] as const,
        status: () => [...queryKeys.license.all, "status"] as const,
        catalog: () => [...queryKeys.license.all, "catalog"] as const,
        invoices: (params?: unknown) => [...queryKeys.license.all, "invoices", params] as const,
        prorate: (params?: unknown) =>
            [...queryKeys.license.all, "prorate", ...(Array.isArray(params) ? params : [params])] as const,
    },
} as const;
