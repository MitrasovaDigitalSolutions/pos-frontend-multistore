// ─── Application Routes ─────────────────────────────────────────────────────

export const ROUTES = {
    // Public
    LOGIN: "/login",

    // Protected - Admin
    ADMIN: "/admin",
    ADMIN_PRODUCTS: "/admin/products",
    ADMIN_PRODUCT_CATALOG: "/admin/catalog",
    ADMIN_CASH_DRAWER: "/admin/cash-drawer",
    ADMIN_CASH_ACCOUNTS: "/admin/cash-accounts",
    ADMIN_STOCK: "/admin/inventory/stock-opname",
    ADMIN_STOCK_LEDGER: "/admin/inventory/stock-ledger",
    ADMIN_STOCK_TRANSFERS: "/admin/inventory/stock-transfer",
    ADMIN_STOCK_TRANSFERS_INCOMING: "/admin/inventory/stock-transfer/terima",
    ADMIN_STOCK_TRANSFERS_VALIDATIONS: "/admin/inventory/stock-transfer/validasi",
    ADMIN_SUPPLIERS: "/admin/suppliers",
    ADMIN_CATEGORIES: "/admin/categories",
    ADMIN_BRANDS: "/admin/brands",
    ADMIN_MEMBERS: "/admin/members",
    ADMIN_EXPENSES: "/admin/expenses",
    ADMIN_EXPENSE_CATEGORIES: "/admin/expenses/categories",
    ADMIN_REPORTS: "/admin/reports",
    ADMIN_REPORTS_CENTRAL: "/admin/reports/central",
    ADMIN_REPORTS_SALES: "/admin/reports/sales",
    ADMIN_REPORTS_SALES_BY_CATEGORY: "/admin/reports/sales/by-category",
    ADMIN_REPORTS_LABARUGI: "/admin/reports/laba-rugi",
    ADMIN_REPORTS_PEMBELIAN: "/admin/reports/pembelian",
    ADMIN_REPORTS_PENGELUARAN: "/admin/reports/pengeluaran",
    ADMIN_EMPLOYEES: "/admin/employees",
    ADMIN_USERS: "/admin/users",
    ADMIN_SETTINGS: "/admin/settings",
    ADMIN_STORES: "/admin/stores",
    ADMIN_AUDIT: "/admin/audit",
    ADMIN_TRANSACTIONS: "/admin/transactions",
    ADMIN_PURCHASE_ORDER: "/admin/purchase/order",
    ADMIN_PURCHASE_ORDER_CREATE: "/admin/purchase/order/new",
    ADMIN_PURCHASE_RECEIVING: "/admin/purchase/receiving",

    ADMIN_PURCHASE_PAYMENT: "/admin/purchase/payment",
    ADMIN_PURCHASE_RETURN: "/admin/purchase/return",
    ADMIN_CONSIGNMENT: "/admin/consignment",
    ADMIN_CONSIGNMENT_PAYMENT: "/admin/consignment/payment",
    ADMIN_REMITTANCE: "/admin/remittance",
    ADMIN_REMITTANCE_VERIFY: "/admin/remittance/verify",
    ADMIN_DEBTS_MEMBER: "/admin/debts/member",
    ADMIN_DEBTS_MEMBER_PAYMENTS: "/admin/debts/member-payments",
    ADMIN_DEBTS_SALES: "/admin/debts/sales",
    ADMIN_ACCOUNTING_BALANCESHEET: "/admin/accounting/balance-sheet",
    ADMIN_ACCOUNTING_MANUAL_JOURNAL: "/admin/accounting/manual-journal",
    ADMIN_ACCOUNTING_COA: "/admin/accounting/coa",
    ADMIN_ACCOUNTING_COA_MAPPING: "/admin/accounting/coa-mapping",
    ADMIN_ACCOUNTING_COUNTERPART_MAPPING: "/admin/accounting/counterpart-mapping",
    ADMIN_ACCOUNTING_JOURNALS: "/admin/accounting/journals",
    ADMIN_ACCOUNTING_GENERAL_LEDGER: "/admin/accounting/general-ledger",
    ADMIN_ACCOUNTING_UNBALANCED: "/admin/accounting/unbalanced",
    ADMIN_ACCOUNTING_CATEGORY_MAPPING: "/admin/accounting/category-mapping",
    ADMIN_SUPPLIER_SALES: "/admin/sales",
    ADMIN_REQUEST_TRANSFERS: "/admin/request-transfer",
    ADMIN_REQUEST_TRANSFERS_INCOMING: "/admin/request-transfer/incoming",
    ADMIN_REQUEST_TRANSFERS_INCOMING_DETAIL: "/admin/request-transfer/incoming/detail",
    ADMIN_REQUEST_TRANSFERS_CREATE: "/admin/request-transfer/create",
    ADMIN_REQUEST_TRANSFERS_DETAIL: "/admin/request-transfer/detail",
    ADMIN_ASSETS: "/admin/assets",
    ADMIN_ASSET_CATEGORIES: "/admin/assets/categories",
    ADMIN_PRODUCTION: "/admin/manufacturing/production",
    ADMIN_PRODUCTION_CREATE: "/admin/manufacturing/production/new",
    ADMIN_PRODUCTION_EDIT: (uid: string) => `/admin/manufacturing/production/${uid}/edit`,
    ADMIN_PRICE_RECOMMENDATIONS: "/admin/manufacturing/price-recommendations",
    ADMIN_PRICE_RECOMMENDATION_DETAIL: (uid: string) => `/admin/manufacturing/price-recommendations/${uid}`,
    ADMIN_PRICING_COST_MAPPINGS: "/admin/manufacturing/cost-mappings",
    ADMIN_PRODUCT_BOM: "/admin/manufacturing/product-bom",
    ADMIN_BOM_COMPONENT_TYPES: "/admin/manufacturing/bom-component-types",
    ADMIN_UNITS: "/admin/units",
    ADMIN_LICENSE: "/admin/license",

    // Protected - Pharmacy Backoffice
    ADMIN_PHARMACY_TEMPLATES: "/admin/pharmacy/templates",
    ADMIN_PHARMACY_TEMPLATES_CREATE: "/admin/pharmacy/templates/create",
    ADMIN_PHARMACY_HISTORY: "/admin/pharmacy/history",

    // Protected - Standalone Pages (no sidebar/header)
    LICENSE: "/licenses",

    // Protected - POS
    CHECKOUT: "/checkout",
    CHECKOUT_COMPOUNDING: "/checkout/compounding",
    CHECKOUT_COMPOUNDING_CREATE: "/checkout/compounding/create",
    CHECKOUT_COMPOUNDING_EDIT: (id: string) => `/checkout/compounding/${id}`,
    PRODUCTS: "/products",

    // Error
    UNAUTHORIZED: "/unauthorized",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];

// ─── Public Routes (no auth required) ───────────────────────────────────────

export const PUBLIC_ROUTES: string[] = [
    ROUTES.LOGIN,
    "/api/auth",
    "/api/storage",
    "/api/proxy/v1/settings/app_name",
    "/api/proxy/v1/settings/app_logo_url"
];

// ─── Auth Routes (redirect to dashboard if already logged in) ───────────────

export const AUTH_ROUTES: string[] = [ROUTES.LOGIN];
