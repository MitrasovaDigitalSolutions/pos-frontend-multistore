# Master Plan Pengujian & QA (Vitest + Playwright E2E)

Dokumen ini adalah rencana pengujian menyeluruh (*end-to-end QA strategy & implementation roadmap*) dari sudut pandang **Senior QA Engineer** untuk aplikasi **POS Multi-Store Frontend**. Seluruh skenario, risiko, bug log, dan target test disusun berdasarkan audit langsung terhadap kode sumber, arsitektur route, store, schema Zod, serta infrastruktur test.

> **Tujuan Dokumen:** Menjadi *living QA tracker* sekaligus matriks skenario uji rinci (**Wave 0 → Wave 7**) yang mencakup *Happy Path*, *Negative/Validation*, *Boundary/Edge Cases*, *Concurrency/Cache*, *Security/RBAC/Policy/Preset*, *Offline/Integrity*, dan *Mobile Responsiveness (`375px`, `768px`, `1280px`)*.

---

## 1. Ringkasan Eksekutif & Audit Baseline Proyek

### Arsitektur & Teknologi Inti
| Aspek | Detail Teknis |
|---|---|
| Framework | Next.js `16.2.7` App Router (`src/proxy.ts` menggantikan `middleware.ts`), React `19.2.4`, TypeScript `5` |
| Styling & UI | Tailwind CSS v4, Shadcn UI / Radix UI / Base UI, mobile-first (`h-[100dvh]`, `pb-28 sm:pb-8`) |
| State & Data Fetching | Zustand `5` (`persist` + `immer`), TanStack Query v5, Axios via catch-all `/api/proxy/[...path]` |
| Auth & Multi-Store | NextAuth v5 (JWT 8 jam, refresh 7 jam), header `X-Store-UID`, `GLOBAL_API_PATTERNS` |
| Offline & PWA | Dexie `4` IndexedDB per-store (`POSDatabase_<storeUid>`), `fake-indexeddb` untuk Vitest, Serwist SW |
| Hardware / Printing | QZ Tray + formatter ESC/POS (`ReceiptFormatter`, `ReceiptFormatter58`, `ReceiptMobileApp58`) |
| Package Manager & Test | `bun`, Vitest `5.1.2` (`pool: "threads"`) + Testing Library + jsdom, Playwright `1.61.1` (Chromium) |

### Skala Cakupan Fitur
- **33 modul fitur** di `src/features/`
- **~100+ route/halaman** di `src/app/` (auth, admin backoffice, POS checkout, pharmacy compounding, standalone `/licenses`)
- **4 role** (`admin`, `manajer_toko`, `supervisor`, `kasir`) & **45 permission** (`src/constants/roles.ts`)
- **3 business preset** (`retail`, `confectionery`, `pharmacy`)
- **11+ add-on lisensi aktif** (`purchasing`, `debts`, `expenses`, `members`, `stock_opname`, `reports`, `accounting`, `consignment`, `production`, `assets`, `multi_store`)
- **8 kebijakan cabang aktif** (`src/hooks/use-branch-policy.ts`)

---

## 2. Bug Log & Temuan Risiko (Deep Research Findings)

| ID | Tingkat | Status | Temuan & Dampak | Lokasi File | Perbaikan / Tindak Lanjut |
|---|---|---|---|---|---|
| **W0-T1** | High | **Fixed** | Vitest hang di Windows/Bun tanpa `--pool=threads`; `bun test` native bentrok dengan `e2e/*.spec.ts`. | `vitest.config.mts` | Menambahkan `pool: "threads"` dan `setupFiles: ["./src/test/setup.ts"]` + `fake-indexeddb/auto`. |
| **W0-T7** | Medium | **Fixed** | `e2e/mock-api-server.mjs` monolitik 952 baris untuk 2 fitur saja. | `e2e/mock-api/*` | Dimodularisasi menjadi `server.mjs`, `state.mjs` (`/__reset` & `/__set-state`), `helpers.mjs`, dan `routes/*.mjs`; handler `SIGINT`/`SIGTERM` & runner `node`. |
| **W0-B1** | High | **Fixed** | `playwright.config.ts` hanya menyetel `NEXT_PUBLIC_API_URL` tanpa `API_URL`, sehingga `getServerApiUrl()` di E2E jatuh ke backend produksi di `.env`. | `playwright.config.ts` | Menambahkan `API_URL: "http://127.0.0.1:18085"` di `webServer[1].env` dan mengganti command `webServer` ke `node` agar teardown Windows bersih. |
| **W1-B1** | High | **Fixed** | Ketidaksinkronan `ROUTE_PRESET_MAP` vs `sidebar-config.ts`: `/admin/manufacturing` memblokir `retail` di guard padahal sidebar menampilkannya; `/admin/pharmacy` & `/checkout/compounding` belum diproteksi preset `pharmacy`. | `src/features/license/components/license-admin-guard.tsx` | `/admin/manufacturing` → `["confectionery", "retail"]`; tambah guard `/admin/pharmacy` & `/checkout/compounding` → `["pharmacy"]`; ekstrak helper murni `evaluateLicenseRouteAccess`. |
| **W1-B2** | High | **Fixed** | User dengan `stores.length === 0` tetap memiliki session cookie NextAuth aktif setelah toast error di `LoginForm`, sehingga bisa bypass navigasi langsung ke `/admin` atau `/checkout`. | `src/features/auth/components/login-form.tsx` | Panggil `await signOut({ redirect: false })` saat `stores.length === 0` dan tambah guard `(session.user.stores?.length ?? 0) > 0` di `useEffect`. |
| **W1-B3** | Medium | **Fixed** | `getLicenseTimeMetrics` menginterpolasi `license.grace_days_remaining` mentah sehingga berpotensi menghasilkan `"Masa Tenggang (undefined Hari)"` jika null/undefined. | `src/features/license/utils/license-time.ts` | Normalisasi `const graceDays = license.grace_days_remaining ?? 0` untuk label, deskripsi, `hoursRemaining`, dan progress bar. |
| **W1-B4** | Medium | **Fixed** | Default `branch_can_transfer_to_other_branch` di `storeSettingsSchema` adalah `"true"`, bertentangan dengan `BRANCH_POLICY_DEFAULTS` & `use-settings-form.ts` (`false`). | `src/features/settings/schemas/settings-schema.ts` | Diselaraskan menjadi `"false"` dan dikunci regression test. |
| **W1-B5** | Medium | **Fixed** | Cache lisensi singleton in-memory 20 detik di `src/proxy.ts` membuat skenario switch lisensi di E2E terkena stale state. | `src/proxy.ts`, `playwright.config.ts` | Mendukung env `LICENSE_PROXY_CACHE_TTL_MS` (diset `"0"` pada Playwright E2E server). |
| **W1-B6** | Critical | **Fixed** | Auth bypass pada `/admin` & `/checkout` untuk user tanpa sesi: `auth(wrapper)` di `src/proxy.ts` mengabaikan return boolean `false` dari `callbacks.authorized`. | `src/lib/auth.config.ts` | Mengembalikan `Response.redirect` eksplisit ke `/login?callbackUrl=...` saat `!isLoggedIn`, serta mengizinkan `/api/*` melewati proxy. |
| **W1-B7** | Medium | **Fixed** | Blok `if (AUTH_ROUTES.includes(pathname))` berada **setelah** `PUBLIC_ROUTES` (yang sudah memuat `"/login"`), sehingga redirect server-side dari `/login` untuk user yang sudah login menjadi *dead code*. | `src/lib/auth.config.ts` | Memindahkan pengecekan `AUTH_ROUTES` sebelum `PUBLIC_ROUTES` di `callbacks.authorized`. |
| **W1-B8** | Low | **Fixed** | Hydration mismatch React 19 pada `/licenses`: `LicenseTopNav` membaca `settings-store` (`app_name` & `app_logo_url`) langsung saat render SSR vs client. | `src/features/license/components/license-top-nav.tsx` | Menjaga nilai awal SSR dengan `useSyncExternalStore` (`isHydrated`) tanpa `setState` di `useEffect`. |
| **W2-B1** | **Critical** | **Fixed** | `useSyncEngine` mengirim `offlineDrawerActions` ke `/v1/cash-drawer-sessions/...` (endpoint salah/404), seharusnya `/v1/cash-drawer/sessions/...`. | `src/features/checkout/hooks/use-sync-engine.ts` | Diselaraskan ke `/v1/cash-drawer/sessions/{uid}/cash-in` & `/cash-out` + dikunci regression test. |
| **W2-B2** | High | **Fixed** | `saveOffline()` menghitung `regularSubtotal` memakai `item.price * item.qty` mentah alih-alih `calculateItemSubtotal(item)` (harga grosir). | `src/features/checkout/components/payment/hooks/use-payment-process.ts` | Memakai `calculateItemSubtotal` & mengisi `diskon_grosir` akurat + dikunci Vitest & E2E. |
| **W2-B3** | High | **Fixed** | `CloseShiftForm` hanya mengecek `offlineTransactions` pending (melewatkan `offlineDebtPayments` & `offlineDrawerActions`); `handleCloseShiftSuccess` belum mereset `cashDrawerSessionId` di NextAuth session. | `src/features/checkout/components/cash-drawer/close-shift-form.tsx`, `src/features/checkout/checkout.tsx` | Cek ketiga tabel offline pending sebelum tutup shift + reset `cashDrawerSessionId: null`. |
| **W2-B4** | Medium | **Fixed** | Root container `/checkout` masih memakai `h-screen` mentah tanpa `h-[100dvh] max-h-[100dvh]`. | `src/features/checkout/checkout.tsx` | Diperbarui ke `h-screen h-[100dvh] max-h-[100dvh]` sesuai standar mobile-first `AGENTS.md`. |
| **W2-B5** | Medium | **Fixed** | `handleRecall` di `useCheckoutState` membuang `discountType` & `discountValue` ketika keranjang aktif di-auto-hold. | `src/features/checkout/hooks/use-checkout-state.ts` | Menyertakan `discountType` & `discountValue` pada `autoHoldItem` + dikunci E2E. |
| **W2-B6** | Medium | **Fixed** | `discountAmount` tidak di-clamp batas bawah `0`, sehingga nilai diskon negatif dapat menaikkan `grandTotal`. | `src/features/checkout/hooks/use-checkout-state.ts` | Menambahkan `Math.max(0, ...)` pada `safeValue` dan `discountAmount`. |
| **W2-B7** | Medium | **Fixed** | `SessionDetailsView` menampilkan total keluar `NaN` (`-Rp 0`) saat `cash_refunds_total` tidak tersedia/undefined. | `src/features/checkout/components/cash-drawer/session-details-view.tsx` | Menambahkan fallback null-safe `(activeSession.cash_out_total \|\| 0) + (activeSession.cash_refunds_total \|\| 0)` (dan `totalInflow`). |
| **W2-B8** | **Critical** | **Fixed** | Modal kritis transaksi offline (`PaymentDialog`, `HoldListDialog`, `ReceiptDialog`, `OfflineTransactionsDialog`, `BukaShiftModal`, `InfoSesiAktifModal`, `PrintReceiptLayout`) di-lazy-load via `next/dynamic`, sehingga gagal mengunduh JS chunk dan tidak terbuka saat kasir offline. | `src/features/checkout/checkout.tsx` | Diubah menjadi static import langsung di `checkout.tsx`; hanya modal non-kritis (`PastTransactionsDialog`, `CashierSettingsDialog`, `CheckoutTutorialController`) tetap dynamic. |
| **W3-B1** | **Critical** | **Fixed** | `FormInput` override `onChange` pada input `poin` (`MemberDialog`) & `points` (`AdjustPointsDialog`) menimpa handler RHF; `poin`/`points` tidak di-coerce, belum ada guard pengurangan melebihi saldo, dan double-submit saat pending. | `src/features/master/members/schemas/member-schema.ts`, `member-dialog.tsx`, `adjust-points-dialog.tsx` | Tambah `z.coerce.number()` & export `adjustPointsSchema`, hapus override `onChange`, tambah guard `subtract > member.poin` & `disabled={isSubmitting \|\| updatePoints.isPending}`. |
| **W3-B2** | High | **Fixed** | `CatalogMatchDialog` membaca `branch_can_create_product` manual dengan fallback `"true"` sehingga cabang dengan kebijakan default `false` tetap bisa melihat tombol **Tambah Produk Baru**. | `src/features/master/products/components/catalog-match-dialog.tsx` | Diganti memakai `useBranchPolicy("branch_can_create_product")` terpusat. |
| **W3-B3** | High | **Fixed** | Nama produk yang diketik di `CatalogMatchDialog` hilang saat lanjut ke `ProductFormDialog` karena hook `useProductFormDialog` me-reset form ke `defaultProductValues`. | `src/features/master/products/hooks/use-product-form-dialog.ts`, `product-form-dialog.tsx`, `products.tsx` | Menambahkan prop `initialName` dari `Products` → `ProductFormDialog` → `useProductFormDialog`. |
| **W3-B4** | High | **Fixed** | Di `StoreProductEditDialog`, saat cabang hanya punya izin `branch_can_edit_master_data` (tanpa `branch_can_edit_product_price`), submit tetap memanggil `updateProductStore.mutate` yang ditolak `403` oleh backend, serta belum memvalidasi grosir sebelum submit. | `src/features/master/products/components/store-product-edit-dialog.tsx` | Jika `!canEditProductPrice && !isCentralStore`, panggil `toggleStatus.mutate` saja tanpa `updateProductStore`; tambah validasi `min_qty_grosir >= 2` & `harga_grosir > 0`. |
| **W3-B5** | High | **Fixed** | `productSchema` belum memvalidasi `min_qty_grosir >= 2` dan `harga_grosir > 0` saat `is_grosir` aktif untuk barang jadi. | `src/features/master/products/schemas/product-schema.ts` | Menambahkan aturan `.superRefine` grosir untuk produk selain `raw_material` & `jasa`. |
| **W3-B6** | High | **Fixed** | URL unduh template import produk menunjuk ke `/api/v1/template-product/download` (404, bukan lewat `/api/proxy/`), dan proxy belum meneruskan header `Content-Disposition`. | `src/features/master/products/components/product-import-export.tsx`, `src/app/api/proxy/[...path]/route.ts` | Diperbaiki ke `/api/proxy/v1/template-product/download` dan meneruskan `Content-Disposition` di API proxy. |
| **W3-B7** | Medium | **Fixed** | `ProductBarcodeDialog.handlePrint` menyisipkan `productName`, `barcode`, dan `priceFormatted` mentah ke `document.write()` (risiko XSS/markup rusak bila nama produk mengandung `<`, `>`, `"`, `&`). | `src/components/shared/product-barcode-dialog.tsx` | Menambahkan dan mengekspor helper `escapeHtml()` untuk seluruh teks dinamis di HTML cetak label. |
| **W3-B8** | Medium | **Fixed** | `CatalogAssignDialog` masih menggunakan `h-[88vh] max-h-[88vh]` mentah alih-alih dynamic viewport height `dvh`. | `src/features/catalog/components/catalog-assign-dialog.tsx` | Diperbarui ke `h-[88dvh] max-h-[88dvh]` sesuai standar mobile-first `AGENTS.md`. |
| **W3-B9** | Low | **Fixed** | Preview laba di `StoreProductEditDialog` menyembunyikan nilai rugi (menampilkan `Rp 0`) saat `harga_jual < harga_beli`. | `src/features/master/products/components/store-product-edit-dialog.tsx` | Menampilkan styling peringatan rose dengan angka negatif dan teks `"Harga jual di bawah harga beli"`. |
| **W3-B10** | **Critical** | **Fixed** | `useProductStores` memanggil `apiGet` alih-alih `apiGetData`, sehingga saat API mengembalikan `{ status: "success", data: [...] }`, `CatalogAssignDialog` crash (`TypeError: assignments.find is not a function`). | `src/features/master/products/api/product-store-api.ts`, `src/features/catalog/components/catalog-assign-dialog.tsx` | Mengganti `apiGet` → `apiGetData` untuk unwrapping `{ status, data }` yang aman (kompatibel raw array & wrapped) + guard `Array.isArray(rawAssignments)`. |
| **W3-T3** | Medium | Audited (Wave 3) | 8 kebijakan cabang aktif di `use-branch-policy.ts` sudah terverifikasi sinkron 100% dengan `settings-schema.ts`; 2 key tambahan dari `plan.md` lama perlu dikonfirmasi kontrak backend pada Wave 4. | `src/hooks/use-branch-policy.ts` | Diverifikasi pada **Wave 3**; evaluasi lanjutan bersama opname/approval di **Wave 4**. |
| **W4-B1** | High | **Fixed** | Typo query param `status_pembayaran=unpauid,pending,partial` (seharusnya `unpaid`). | `src/shared/api/endpoints.ts` L146 | Diperbaiki menjadi `unpaid,pending,partial` + dikunci unit test `purchase-schemas-and-endpoints.test.ts`. |
| **W4-B2** | High | **Fixed** | `receivingFinalizeSchema` belum memblokir nominal DP kredit melebihi `nilai_faktur`, serta 9 file dialog/halaman Purchase masih memakai `vh` mentah alih-alih `dvh`. | `src/features/purchase/components/receiving/receiving-finalize-dialog.tsx`, `po-header-dialog.tsx`, `price-alert-dialog.tsx`, `receiving-detail-dialog.tsx`, `receiving-dialog.tsx`, `receiving-header-dialog.tsx`, `return-detail-dialog.tsx`, `return-header-dialog.tsx`, `placeholder-page.tsx` | Export `receivingFinalizeSchema` + validasi DP `<= nilai_faktur` di `superRefine`; migrasi seluruh `vh` → `dvh` sesuai `AGENTS.md` §8. |
| **W4-B3** | **Critical** | **Fixed** | `usePaymentSummary` belum unwrap response envelope `ApiResponse<PaymentSummary>`, guard overpayment di `PaymentCreatePage` dilewati saat `activeSummary` belum siap, `voidPaymentSchema` tidak di-`.trim()`, dan invalidasi cache `useBulkReplacePurchaseReturnItems` tidak memakai `queryKeys.purchase.returnDetail`. | `src/features/purchase/api/purchase-api.ts`, `payment-create-page/index.tsx`, `void-payment-dialog.tsx` | Support unwrap flat maupun `{ status, data }` + fallback agregasi; perketat guard overpayment; export `voidPaymentSchema` dengan `.trim()`; selaraskan query key invalidation. |
| **W4-B4** | High | **Fixed** | `ReturnItemsContainer` mengirim object literal baru setiap render ke `ReturnFinalizeDialog`, memicu `reset()` form berulang yang bisa menghapus input user. | `src/features/purchase/components/return/return-items-page/index.tsx`, `return-finalize-dialog.tsx` | Memoize `draftReturnObj` dengan `useWatch` & `useMemo`; export `returnFinalizeSchema`; jaga `reset()` hanya saat dialog transisi buka / `receivingUid`/`isPaid` berubah lewat refs. |
| **W4-B5** | High | **Fixed** | Kebijakan `branch_can_direct_purchase = false` & izin `manage_purchase` hanya menonaktifkan tombol di list — akses URL langsung `/admin/purchase/order/new` & `/admin/purchase/receiving/new` masih bisa masuk. | `src/features/purchase/components/purchase-order/po-items-page/index.tsx`, `receiving-items-page/index.tsx` | Menambahkan guard `AccessDeniedState` untuk `!hasManagePurchase` dan `isNew && !canDirectPurchase`. |
| **W4-B6** | **Critical** | **Fixed** | `opnameHeaderSchema` & `adjustmentSchema` belum di-`.trim()`; `OpnameList`, `OpnameDetailPage`, & `OpnameItemsPage` belum memblokir aksi saat `branch_can_stock_opname = false`, tanpa `manage_inventory`, atau status non-draft. | `src/features/stock/schemas/opname-schema.ts`, `adjustment-schema.ts`, `opname-list.tsx`, `opname-detail-page.tsx`, `opname-items-page/index.tsx` | Tambah `.trim()` pada kedua schema; gate seluruh aksi edit/hapus/finalisasi dengan `hasManageInventory && canStockOpname` dan kunci `AccessDeniedState` untuk status non-draft. |
| **W4-B7** | High | **Fixed** | `RequestTransferListPage` memanggil query `outgoing` dan `incoming` sekaligus tanpa `enabled`; halaman create/incoming detail belum di-guard `manage_request_transfers`; `requestTransferSchema` meloloskan array berisi seluruh item `kuantitas: 0`. | `src/features/request-transfer/api/request-transfer-api.ts`, `request-transfer-list-page.tsx`, `request-transfer-create-page.tsx`, `request-transfer-incoming-detail-page.tsx`, `request-transfer-schema.ts` | Tambah `options.enabled` untuk query sesuai `mode`; tambah guard `AccessDeniedState` & sembunyikan aksi tanpa izin; tambah `.refine()` minimal 1 item dengan `kuantitas > 0`. |
| **W4-B8** | High | **Fixed** | `transferItemSchema` belum membatasi komisi persentase `<= 100%`; `TransferCreatePage` belum di-guard `manage_stock_transfers`, non-draft edit lock, dan self-transfer; `TransferDetailPage` punya typo `space-y-6animate-pulse` & belum mengecek `canView`/`canManage`. | `src/features/stock-transfer/schemas/transfer-schema.ts`, `transfer-create-page.tsx`, `transfer-detail-page.tsx` | Tambah batas `<= 100%` + clamp di `updateKomisi`; tambah guard izin, draft lock, dan self-transfer; perbaiki typo className & gate aksi detail transfer pada `canManage`. |
| **W4-B9** | High | **Fixed** | Saat memfinalisasi **draft** penerimaan yang sudah tersimpan, perubahan `update_harga_jual`/`harga_jual_baru`/`margin_baru` dari `PriceAlertDialog` tertimpa oleh default `itemsPayload` sebelum `completeReceiving`. | `src/features/purchase/hooks/use-receiving-finalizer.ts` | Simpan & gunakan `bulkItemsPayload` pada cabang draft finalize, serta reset `null` saat `handleCompleteWithoutPrices`/`handleFinalizeClose`. |
| **W4-B10** | Medium | **Fixed** | `ReceivingConfirmDialog` memakai `id` duplikat pada `DialogContent` & `<form>`, belum menahan double-submit Enter saat `isLoading`, dan menutup dialog meski submit gagal. | `src/features/stock-transfer/components/detail/receiving-confirm-dialog.tsx`, `transfer-detail-items-table.tsx`, `use-transfer-detail-items-columns.tsx`, `transfer-detail-page.tsx` | Ganti id form → `transfer-dialog-confirm-receive-form`; guard `if (isLoading) return;`; propagasi `Promise<boolean \| void>` agar dialog tetap terbuka saat gagal. |
| **W5-B1** | Medium | **Fixed** | Dua blok `if` tumpang tindih untuk remittance (`Setoran Toko` vs `Setoran Cabang`) di `ledger-helpers.ts`, menyebabkan baris yang hanya membawa `store_remittance_uid` jatuh ke label generic `Transfer`. (**W5-T4**) | `src/features/cash/utils/ledger-helpers.ts` | Menggabungkan pengecekan `movement.store_remittance_uid` ke blok `if` remittance pertama sebelum blok `transfer`, menghapus blok duplikat kedua dan unused import `IconBuildingBank`. |
| **W5-B2** | High | **Fixed** | `cashAccountSchema.nama` belum di-`.trim()`; `CashAccountsDashboard` belum memblokir akses langsung tanpa izin (`manage_cash_accounts` / `view_cash_drawer`) serta belum menggunakan `pb-28 sm:pb-8`. | `src/features/cash/schemas/cash-schema.ts`, `src/features/cash/components/cash-accounts-dashboard.tsx` | Tambah `.trim()` pada `nama`; guard `<AccessDeniedState>` + `useCashAccounts({ enabled: canViewCash })` + `pb-28 sm:pb-8`. |
| **W5-B3** | High | **Fixed** | `expense-schema.ts` belum me-`.trim()` `nama`, belum mewajibkan `hari_jatuh_tempo` saat `is_recurring: true`, dan belum meng-coerce `amount`; `useExpenseCategories`/`useUpcomingExpenses` memakai `apiGet` (tidak unwrap envelope); halaman pengeluaran/kategori belum di-guard `canViewExpenses`. | `src/features/expenses/schemas/expense-schema.ts`, `expenses-api.ts`, `expenses.tsx`, `expense-categories.tsx`, `expense-dialog.tsx`, `category-dialog.tsx` | Tambah `.trim()`, `.superRefine` jatuh tempo, dan `z.coerce.number()`; ganti `apiGet` → `apiGetData`; tambah guard `<AccessDeniedState>` + `pb-28 sm:pb-8` + `grid-cols-1 sm:grid-cols-2`. |
| **W5-B4** | High | **Fixed** | `PayDebtDialog` belum menahan double-submit saat `isPending`; `voidPaymentSchema` belum di-export & `.trim()`; `DebtHistoryDialog` masih memakai `vh` mentah alih-alih `dvh`. | `src/features/debts/components/pay-debt-dialog/index.tsx`, `member-payment-void-dialog.tsx`, `debt-history-dialog.tsx` | Tambah guard `if (!isValid \|\| isPending) return;`; export `voidPaymentSchema` dengan `.trim()`; migrasi `max-h-[85dvh]`. |
| **W5-B5** | High | **Fixed** | `SupplierDebtsDetailPage` tetap menampilkan checkbox aktif, tombol `Bayar`, dan tombol `Pelunasan Sekaligus` bagi user yang hanya memiliki `view_purchase` tanpa `manage_purchase`. | `src/features/debts/components/supplier-debts-detail-page.tsx` | Gate seluruh checkbox, tombol single `Bayar`, dan toolbar `Pelunasan Sekaligus` pada `hasManagePurchase`. |
| **W5-B6** | High | **Fixed** | `consignment-schema.ts` belum meng-coerce `kuantitas`/`harga_beli`/`jumlah_bayar` dan belum memvalidasi `tanggal_jatuh_tempo >= tanggal_terima`; pembayaran konsinyasi belum menginvalidasi `queryKeys.cashAccounts.all` dan belum punya guard overpayment/`isPending`; dialog price alert memakai `vh`. | `src/features/consignment/schemas/consignment-schema.ts`, `consignment-api.ts`, `consignment-payment-dialog.tsx`, `consignment-create-page.tsx`, `consignment-price-alert-dialog.tsx` | Tambah `z.coerce.number()`, `.refine` urutan tanggal, resolver cast Zod v4, invalidasi cache `cashAccounts`, guard `isPending` & `amount > sisaHutang`, migrasi `max-h-[90dvh]`. |
| **W5-B7** | High | **Fixed** | Halaman list, create/edit, dan payment konsinyasi belum memblokir akses langsung tanpa izin (`view_consignment`/`manage_consignment`) maupun mengunci edit pada status non-draft. | `src/features/consignment/components/list/consignment-list.tsx`, `create/consignment-create-page.tsx`, `payment/consignment-payment-page.tsx` | Tambah guard `<AccessDeniedState>`, action gating berdasarkan izin, dan kunci `"Status Terkunci"` untuk edit non-draft. |
| **W5-B8** | High | **Fixed** | `RemittanceDashboard` dan `RemittanceVerifyDashboard` belum di-guard izin (`view_remittances` / `verify_remittances`) untuk akses URL langsung. | `src/features/remittance/components/remittance-dashboard.tsx`, `verify/remittance-verify-dashboard.tsx` | Tambah guard `<AccessDeniedState>` memakai `hasPermission(userRoles, userPermissions, ...)`. |
| **W5-B9** | High | **Fixed** | `rejectRemittanceSchema.alasan` belum di-`.trim()`; mutasi create/verify/reject remittance belum menginvalidasi `queryKeys.cashAccounts.all`; `CreateRemittanceDialog` belum memeriksa saldo akun kas asal & `isPending`. | `src/features/remittance/schemas/remittance-schema.ts`, `remittance-api.ts`, `create-remittance-dialog.tsx` | Tambah `.trim()`, invalidasi `queryKeys.cashAccounts.all`, serta guard `isPending` dan saldo kas asal cukup. |
| **W5-B10** | Medium | **Fixed** | `RemittanceProofModal` masih memakai `vh` mentah; `RemittanceRejectDialog` belum mereset form saat modal ditutup. | `src/features/remittance/components/remittance-proof-modal.tsx`, `verify/remittance-reject-dialog.tsx` | Migrasi ke `max-h-[60dvh]` / `max-h-[55dvh]` dan reset form di dalam `handleOpenChange` saat `open === false`. |
| **W5-T4** | Low | **Fixed** | Dua blok `if` tumpang tindih untuk remittance (`Setoran Toko` vs `Setoran Cabang`) di `ledger-helpers.ts`. | `src/features/cash/utils/ledger-helpers.ts` | Diselesaikan bersamaan pada **W5-B1** dan diverifikasi unit test + E2E (`Setoran Toko`). |
| **W6-B1** | High | **Fixed** | `CoaPickerDialog` selalu memfilter `isPostable: true` sehingga parent akun non-postable tidak bisa dipilih saat tambah/edit COA, serta belum mereset pencarian/tab saat ditutup dan belum mengecualikan self + descendants. | `src/features/accounting/api/coa-api.ts`, `coa-picker-dialog.tsx`, `coa-picker-trigger.tsx`, `form-coa-picker.tsx`, `coa-dialog.tsx` | Tambah `options?: { enabled?: boolean }`, `isPostable?: boolean \| null`, `excludeUids` (self + seluruh descendant), `85dvh`, dan reset search/tab saat dialog ditutup. |
| **W6-B2** | **Critical** | **Fixed** | `useManualJournalDetail`/`useParentCategories` belum unwrap `apiGetData`; `manualJournalSchema` belum `.trim()` & meloloskan Debit+Kredit di 1 baris; status `voided` belum tampil badge rose; error state menampilkan skeleton tak terbatas. | `src/features/accounting/api/manual-journal-api.ts`, `parent-categories-api.ts`, `manual-journal-schema.ts`, `use-manual-journal-editor.ts`, `journal-editor-table-row.tsx`, `journal-editor-mobile-list.tsx`, `journal-editor-header.tsx`, `balance-sheet-detail.tsx`, `balance-sheet/index.tsx`, `manual-journal-editor-page.tsx` | Ganti ke `apiGetData`, tambah `.trim()`, larang D+K 1 baris & auto-clear lawan, toleransi `<= 0.01`, guard `isPending` & blok edit non-draft, badge rose `Voided:`, serta fallback error state. |
| **W6-B3** | High | **Fixed** | Query laporan akuntansi (`balance-sheet`, `general-ledger`, `unbalanced`) dan halaman jurnal belum digating dengan `enabled` & `<AccessDeniedState>` maupun permission aksi (`manage_manual_journals` / `Seimbangkan`). | `src/features/accounting/api/reports-api.ts`, `balance-sheet/index.tsx`, `buku-besar-view.tsx`, `unbalanced-entries-view.tsx`, `journals-page.tsx`, `journal-list.tsx` | Tambah `options?: { enabled?: boolean }`, guard `<AccessDeniedState>`, selaraskan `view_manual_journals`/`manage_manual_journals`/`view_reports`, gate aksi create/edit/void/Seimbangkan, `pb-28 sm:pb-8`. |
| **W6-B4** | Medium | **Fixed** | Subtotal pohon neraca berpotensi double-count; `formatPortion` membagi 0; schema/dialog akuntansi kurang `.trim()`, `isPending` guard, `noopener,noreferrer`, `pb-28 sm:pb-8`, `<Suspense>`, dan `formatDate` null-safe. | `src/features/accounting/schemas/coa-schema.ts`, `counterpart-mapping-schema.ts`, `parent-category-dialog.tsx`, `balance-sheet-tree-utils.ts`, `balance-sheet-item-detail-table.tsx`, `balance-entry-dialog.tsx`, `use-coa-mapping-form.ts`, `coa-mapping-manager.tsx`, `backfill-section.tsx`, `category-mapping-manager.tsx`, `counterpart-quick-add.tsx`, `counterpart-mapping-page.tsx`, `coa-page.tsx`, `balance-sheet-dashboard.tsx`, `balance-sheet-editor.tsx`, `src/app/(protected)/admin/accounting/*/page.tsx` | Tambah `.trim()`, cegah double-count subtotal & return `"0%"` saat pembagi 0, `formatDate(...) \|\| "-"`, `hasOwnProperty` clear preservation, label standar `"Simpan Perubahan"`/`"Menyimpan..."`, `75dvh`, `<Suspense fallback={null}>`, `noopener,noreferrer`. |
| **W6-B5** | High | **Fixed** | Halaman Aset & Kategori Aset belum memblokir akses langsung tanpa izin (`AccessDeniedState`), `useAssets`/`useAssetCategories` belum punya `enabled`, pagination belum terhubung, status `dihapus` belum terkunci, & `"Kas Masuk"` aset terjual fallback menyesatkan ke akun beli. | `src/features/assets/api/assets-api.ts`, `asset-categories-api.ts`, `assets-page.tsx`, `asset-categories-page.tsx`, `asset-table.tsx`, `asset-detail-sheet.tsx` | Tambah `enabled` gating, guard `<AccessDeniedState>`, wiring pagination, kunci aksi pada `dihapus` & `dijual`, hapus fallback menyesatkan pada `"Kas Masuk"`, `pb-28 sm:pb-8`. |
| **W6-B6** | High | **Fixed** | Mutasi jual aset memakai key `["cash-accounts"]` salah & kurang invalidasi `reports`/`assetCategories`; tanggal default pakai UTC `.toISOString()`; kurang `.trim()`, validasi `nilai_residu < harga_perolehan`, `tanggal_jual >= tanggal_perolehan`, CoA aset vs akumulasi sama, guard `isPending`, & pesan error inline. | `src/features/assets/api/assets-api.ts`, `asset-schema.ts`, `asset-category-schema.ts`, `use-asset-form.ts`, `use-asset-sell-form.ts`, `asset-detail-depreciation-form.tsx`, `asset-penyusutan-dialog.tsx`, `asset-bulk-penyusutan-dialog.tsx`, `asset-category-form-dialog.tsx`, `asset-identity-fields.tsx`, `asset-funding-fields.tsx`, `asset-form-edit-view.tsx` | Selaraskan invalidasi cache (`queryKeys.reports.all`, `queryKeys.assetCategories.all`, `queryKeys.cashAccounts.all`), ganti ke `todayStr()`, tambah `.trim()`, validasi residu/tanggal/CoA, guard `isPending`, dan tampilkan error inline. |
| **W6-B7** | High | **Fixed** | API Laporan/Dashboard/Audit/Categories belum mendukung `options?: { enabled?: boolean }`, `useTransactions` belum unwrap `apiGetList`, serta halaman laporan/konsolidasi pusat/audit/dashboard belum di-guard RBAC & HQ-only. | `src/features/reports/api/central-reports-api.ts`, `reports-api.ts`, `src/features/dashboard/api/dashboard-api.ts`, `src/features/stock/api/stock-api.ts`, `src/features/master/categories/api/categories-api.ts`, `central-report-page.tsx`, `central-header-filters.tsx`, `sales-by-category-view.tsx`, `dashboard.tsx`, `laba-rugi-report.tsx`, `pembelian-report.tsx`, `pengeluaran-report.tsx`, `penjualan-report.tsx`, `audit.tsx` | Tambah `options?: { enabled?: boolean }`, `apiGetList` pada `useTransactions`, guard `<AccessDeniedState>` (RBAC + HQ-only untuk Central Reports) & `useStores` gated `isAdmin`. |
| **W6-B8** | Medium | **Fixed** | Filter rentang tanggal terbalik (`from > to`) belum divalidasi lintas laporan/dashboard; `print-confirm-dialog` reset form setiap render; print URL dirakit manual tanpa `URLSearchParams`/`noopener,noreferrer`; `penjualan-report` tidak reset `page=1` saat ubah `perPage`/`sortOrder`. | `src/lib/date-utils.ts`, `print-confirm-dialog.tsx`, 5 report header filters, `penjualan-report.tsx`, `pengeluaran-report.tsx` | Tambah helper `isInvalidDateRange`, reset dialog hanya transisi closed→open (`prevOpenRef`), gunakan `URLSearchParams` + `"noopener,noreferrer"`, reset `page=1`, dan `hasReportData={!!activeData}`. |
| **W6-B9** | High | **Fixed** | `RevenueChart` menampilkan data demo palsu (`40000`) saat kosong & kehilangan `CustomTooltip`; grafik/tabel laporan & dashboard rentan nilai `null`/negatif, pembagian 0 (`NaN%`), urutan tanggal tidak kronologis, dan overflow horizontal di mobile. | `revenue-chart.tsx`, `recent-orders-table.tsx`, `sales-statistics.tsx`, `stat-mini-cards.tsx`, `sales-by-category-table.tsx`, `sales-by-category-chart.tsx`, `central-sales-chart.tsx`, `laba-rugi-details-table.tsx` | Tampilkan empty state jujur + pulihkan `CustomTooltip`, `Math.abs(v)` pada Y-axis, null-safe items/numbers, `"0%"` saat total=0, kronologis sort, format negatif rose, `overflow-x-auto`, dan touch target `h-9`. |
| **W6-B10** | Medium | **Fixed** | `AuditInspector` rawan crash pada JSON/user/items null, clipboard tanpa `try/catch`, overflow di tab/diff/items table, kelas Tailwind invalid (`emerald-650`/`slate-150`/`emerald-955`); `audit.tsx` belum reset `page=1` saat ganti filter modul. | `src/features/audit/components/audit-inspector.tsx`, `audit.tsx`, `audit-timeline.tsx` | Export `toPlainRecord` null-safe, bungkus clipboard `try/catch`, tambah `overflow-x-auto`, perbaiki kelas Tailwind invalid, render-time reset `moduleKey`→`page=1`, skeleton `isLoading` only. |
| **W6-B11** | Medium | **Fixed** | `BaseDialog` dan `PrintPreviewDialog` masih memakai `vh` mentah alih-alih dynamic viewport height `dvh` dan tombol preview kurang responsif di mobile. | `src/components/ui/base-dialog.tsx`, `src/components/shared/print-preview-dialog.tsx` | Migrasi ke `90dvh` (`BaseDialog`) & `85dvh`/`65dvh`/`50dvh` + `flex-col-reverse sm:flex-row` (`PrintPreviewDialog`). |
| **W6-B12** | High | **Fixed** | **Ditemukan saat Playwright E2E Wave 6:** Saat hard-navigation (`page.goto`), 6 halaman laporan langsung merender `<AccessDeniedState>` ("Akses Ditolak") sesaat ketika `useSession().status === "loading"`. | `laba-rugi-report.tsx`, `central-report-page.tsx`, `sales-by-category-view.tsx`, `pembelian-report.tsx`, `pengeluaran-report.tsx`, `penjualan-report.tsx` | Tambah guard `if (status === "loading") return <Skeleton />` sebelum pengecekan `<AccessDeniedState>` agar tidak flash `"Akses Ditolak"` bagi user berizin. |
| **W7-B1** | **Critical** | **Fixed** | XSS HTML injection pada builder struk thermal 58mm (seluruh field racikan & umum diinterpolasi mentah); `TransactionPrintReceipt` belum memakai `extractCompoundedItems` sehingga melewatkan `prescriptionHistories`. | `src/utils/ReceiptFormatter58.ts`, `src/features/transactions/components/detail/transaction-print-receipt.tsx` | Export & terapkan `escapeHtml()` pada seluruh field dinamis struk thermal; gunakan `extractCompoundedItems(transaction)` terpusat. |
| **W7-B2** | **Critical** | **Fixed** | Alur Hold / Recall di kasir membuang item racikan (`compoundedItems`) dan meninggalkan racikan lama menempel di keranjang aktif. | `src/features/checkout/types/index.ts`, `src/features/pharmacy/hooks/use-pharmacy-checkout-store.ts`, `src/features/checkout/hooks/use-checkout-state.ts` | Tambah `compoundedItems` pada `HoldTransaction`, `setCompoundedItems` di store, simpan/hitung/bersihkan saat Hold & auto-hold, dan pulihkan saat Recall. |
| **W7-B3** | High | **Fixed** | `usePharmacyCheckoutStore` disimpan di `localStorage` tanpa isolasi toko/logout & tanpa gate `mounted` (risiko kebocoran racikan antar cabang/user & hydration mismatch); payload checkout mengirim field UI berlebih & clear sebelum cek `res.data`. | `src/features/pharmacy/hooks/use-pharmacy-checkout-store.ts`, `use-checkout-state.ts`, `store-switcher.tsx`, `cashier-settings-dialog.tsx`, `src/lib/auth-helpers.ts`, `use-payment-process.ts` | Pindah ke `sessionStorage`, clear tanpa syarat saat pindah toko & logout, gate `mounted`, strip field UI ke DTO bersih, clear hanya saat `res.data` tersedia. |
| **W7-B4** | **Critical** | **Fixed** | **Risiko dosis klinis:** saat formula tidak terkunci (`!isLockedToTemplate`) dan `jumlah_kemasan` diubah, `base_kuantitas` & `dosis_per_kemasan` tidak dihitung ulang (berpotensi 2× overdosis); celah `NaN`/stok/status/harga & reload `[draftId]`. | `src/features/pharmacy/utils/pharmacy-calc.ts`, `use-compounding-form.ts`, `use-template-form.ts`, `src/features/pharmacy/types/index.ts` | Guard `Number.isFinite`, hitung ulang `base_kuantitas` & `dosis_per_kemasan` saat unlocked, tolak produk non-aktif/bahan baku/stok habis, bulatkan subtotal, tambah hidrasi `[draftId]`, wire `templateFormSchema` via `zodResolver`. |
| **W7-B5** | High | **Fixed** | Seluruh query Pharmacy belum punya `enabled`, dialog tertutup tetap fetch, pagination rapuh untuk envelope `{ data, meta }`, cache lintas fitur (`pharmacy`/`products`) tidak terinvalidasi, & 6 halaman Pharmacy tanpa RBAC/loading skeleton guard. | `src/features/pharmacy/api/pharmacy-api.ts`, `src/lib/cache-invalidation.ts`, `checkout-api.ts`, `template-picker-dialog.tsx`, `template-list-table.tsx`, `history-list-table.tsx`, `checkout-compounding-list-view.tsx`, `compounding-page-view.tsx`, `src/app/(protected)/admin/pharmacy/*/page.tsx` | Tambah `enabled` & hapus `search: ""`, invalidasi `["pharmacy"]` / `invalidateStockQueries`, normalisasi dual envelope pagination, tambah skeleton `sessionStatus === "loading" \|\| isLicenseLoading` & RBAC `view_sales`/`create_sales`. |
| **W7-B6** | High | **Fixed** | Schema Pharmacy kurang `.trim()`/`.finite()`/`regex` tanggal/unik bahan & jebakan `z.coerce.number().nullable()`; bug off-by-one tanggal kedaluarsa UTC; `BatchListDialog` menyimpan batch lama; `UnitConversionDialog` memakai `confirm()` native & membuang harga `0`. | `src/features/pharmacy/schemas/*.ts`, `batch-badge.tsx`, `src/features/checkout/utils/batch-utils.ts`, `batch-list-dialog.tsx`, `unit-conversion-dialog.tsx` | Tambah `.trim()`, `.finite()`, `z.preprocess`, `^\d{4}-\d{2}-\d{2}$`, refine duplikat, `templateFormSchema`; hitung `diffDays` kalender lokal; reset `localBatches`; ganti `confirm()` ke `ConfirmDialog` & pertahankan harga `0`. |
| **W7-B7** | Medium | **Fixed** | Workspace racikan `overflow-hidden` memotong kolom kanan di mobile (`< lg`); tombol `Escape` di `BarcodeInput` membocorkan event dan menutup form tanpa simpan; `vh` mentah & label submit belum standar. | `compounding-page-view.tsx`, `template-create-page-view.tsx`, `checkout-compounding-list-view.tsx`, `template-ingredient-editor.tsx`, `barcode-input.tsx`, `receipt-dialog.tsx`, `product-search-dialog.tsx` | Ubah ke `min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden`, `e.stopPropagation()` pada Escape, migrasi `dvh`, `overflow-x-auto`, standar label `"Simpan Perubahan"` / `"Simpan Template"` / `"Menyimpan..."`. |
| **W7-B8** | **Critical** | **Fixed** | `CopyBomDialog` tidak membungkus `<form>` dengan `<FormProvider>`, sehingga input `ratio` mengikat ke form parent dan selalu mengirim `1.0`. | `src/features/manufacturing/product-bom/components/copy-bom-dialog.tsx` | Bungkus `<form>` dengan `<FormProvider {...methods}>`, guard `isPending`, dan selaraskan label loading `"Menyimpan..."`. |
| **W7-B9** | **Critical** | **Fixed** | Saat operator produksi tanpa izin kas/expense mengedit draft produksi yang memiliki biaya batch, `buildPayload()` menghapus `additional_costs: []` & `cash_account_uid: null` secara diam-diam. | `src/features/production/hooks/use-production-create.ts` | Tetap hitung `totalPengeluaranKasBatch` dari `watchedAdditionalCosts` & pertahankan `sourceProduction.additional_costs` (terfilter UID valid) + `cash_account_uid` saat edit oleh non-finance. |
| **W7-B10** | High | **Fixed** | 8 halaman Manufaktur/Produksi/Pricing memunculkan flash `"Akses Ditolak"` saat `useSession().status === "loading"`; query belum di-gate `enabled`; `ProductBomEditor` & `ProductionReviewPage` belum meng-gate aksi tulis. | `bom-component-types.tsx`, `product-bom.tsx`, `product-bom-editor.tsx`, `production.tsx`, `production-create-page.tsx`, `production-review-page.tsx`, `price-radar-page.tsx`, `cost-mapping-board.tsx`, `product-pricing-workspace.tsx`, `bom-component-types-api.ts`, `products-api.ts`, `production-api.ts` | Tambah skeleton `status === "loading"`, `options?: { enabled?: boolean }`, reset `selectedProductionUid` saat dialog tutup, & gate aksi tulis (`manage_production`). |
| **W7-B11** | High | **Fixed** | `ProductPricingWorkspace` menampilkan skeleton tak terbatas saat API 404/error & menelan error saat apply harga sehingga modal tetap tertutup; mutasi produksi tidak menginvalidasi cache Pricing. | `src/features/pricing/components/detail/product-pricing-workspace.tsx`, `src/features/production/api/production-api.ts` | Tambah fallback error/not-found dengan tombol Kembali & Coba Lagi; rethrow error `handleApplyFinalPrice`; panggil `invalidatePricingQueries(queryClient)` di 4 mutasi produksi. |
| **W7-B12** | Medium | **Fixed** | Tanggal default UTC `.toISOString().split("T")[0]` di produksi; fallback konveksi `"kain_utama"` di BOM; kurang `.trim()`/`.finite()`/validasi urutan tanggal di schema & kalkulator; `isSyncing={false}` hardcoded di cost mapping; `perPage` tidak reset `page=1`; loop `while (hasMore)` tanpa batas; header mobile & `pb-28 sm:pb-8`. | `use-production-create.ts`, `production-finalize-dialog.tsx`, `product-bom-editor.tsx`, `bom-component-type-schema.ts`, `product-bom-schema.ts`, `production-schema.ts`, `pricing-schema.ts`, `production-calculator.ts`, `pricing-calculator.ts`, `cost-mapping-board.tsx`, `production.tsx`, `pricing-api.ts`, `bom-component-type-list.tsx` | Ganti `todayStr()`, fallback `chosen?.kode \|\| ""`, tambah `.trim()`/`.finite()`/date-order, clamp kalkulator, `isSyncing={syncMutation.isPending}`, reset `page=1`, `MAX_BULK_PAGES = 100`, `flex-col sm:flex-row`, `pb-28 sm:pb-8`. |
| **W7-B13** | Medium | **Fixed** | Redirect legacy `/admin/inventory/production/new` membuang query string (`?copyFrom=`); rute `/admin/inventory/production/[id]` 404; permission parent `"Manufaktur"` punya key mati & `getNavTitle` fallback ke `"Dashboard Admin"` untuk rute BOM. | `src/app/(protected)/admin/inventory/production/new/page.tsx`, `[id]/page.tsx`, `src/components/layout/sidebar-config.ts` | Teruskan `searchParams` pada redirect, buat redirect `[id]`, bersihkan permission mati `"Manufaktur"`, & tambah judul di `getNavTitle`. |
| **W7-B14** | Medium | **Fixed** | Mock API belum memiliki endpoint `/api/v1/pharmacy/*` maupun `PUT`/`DELETE`/`finalize` produksi; `POST /api/v1/transactions` belum mencatat `compounded_items` & `pharmacyHistory`. | `e2e/mock-api/state.mjs`, `e2e/mock-api/routes/pharmacy.mjs`, `server.mjs`, `checkout-drawer.mjs`, `production-pricing.mjs` | Tambah `buildInitialWave7State()`, route CRUD penuh Pharmacy & Produksi, serta simpan `compounded_items` ke riwayat resep. |
| **W2-T5** | Low | **Fixed** | Legacy `src/stores/cart-store.ts` masih men-hardcode PPN 11% (tidak dipakai alur checkout aktif — terverifikasi 0 referensi). | `src/stores/cart-store.ts` | Dihapus (`src/stores/cart-store.ts`) karena tidak lagi memiliki referensi di `src/` maupun `e2e/`. |

---

## 3. Strategi QA Senior & Peta Dependency

Pendekatan **Risk-Based Testing + Dependency-First + Testing Pyramid**:
- **70% Vitest** — validasi cepat & deterministik untuk kalkulator, schema Zod, store Zustand, interceptor Axios, routing/visibility sidebar, helper tanggal/barcode, serta IndexedDB offline sync.
- **25% Playwright E2E** — menguji integrasi Next.js 16 App Router, `src/proxy.ts`, NextAuth cookie/session, multi-store switching, license gating, dialog multi-tahap, dan alur bisnis kritis.
- **5% Responsive & Exploratory QA** — verifikasi overflow horizontal, touch target `36–44px`, dan `h-[100dvh]` di `375×812` (Mobile), `768×1024` (Tablet), dan `1280×800` (Desktop).

```text
[Wave 0] Test Infrastructure & Modular Mock API  ──► DONE
    │
    ▼
[Wave 1] Auth, RBAC, License Gating, Multi-Store & Branch Policy  ──► DONE (pending final verification count)
    │
    ▼
[Wave 2] Cash Drawer, POS Checkout, Offline Sync & Receipt Normalizer  (P0 — Core Revenue)
    │
    ├──► [Wave 3] Master Data & Katalog Multi-Toko  (P1)
    │        │
    │        ▼
    │    [Wave 4] Purchasing, Stock Opname, Ledger & Transfer  (P1)
    │        │
    │        ▼
    │    [Wave 5] Cash Accounts, Expenses, Debts, Consignment & Remittance  (P1)
    │        │
    │        ▼
    │    [Wave 6] Accounting (ERP), Assets, Reports & Audit Log  (P2)
    │
    └──► [Wave 7] Pharmacy Preset & Regression (Manufacturing/Pricing)  (P2)
```

---

## 4. Matriks Skenario Pengujian Detail (Per Wave)

### Wave 0 — Fondasi Testing & Modular Mock API
| ID | Skenario | Jenis | Target File |
|---|---|---|---|
| **W0-INF-01** | Vitest berjalan stabil dengan `pool: "threads"` di Windows/Bun tanpa hang | Config | `vitest.config.mts` |
| **W0-INF-02** | Setup jsdom global (`jest-dom`, `fake-indexeddb/auto`, `matchMedia`, `ResizeObserver`) | Config | `src/test/setup.ts` |
| **W0-INF-03** | `LICENSE_PROXY_CACHE_TTL_MS=0` aktif untuk E2E agar tidak terjadi stale license cache | Config | `playwright.config.ts`, `src/proxy.ts` |
| **W0-INF-04** | Mock API terpecah per domain dengan `/__reset` & `/__set-state` deterministik | E2E Infra | `e2e/mock-api/*.mjs`, `e2e/mock-api/routes/*.mjs` |
| **W0-INF-05** | Shared E2E fixtures (`loginAs`, `submitLogin`, `setMockState`, `resetMockState`, `assertNoHorizontalOverflow`) | E2E Infra | `e2e/fixtures/auth.ts` |
| **W0-INF-06** | Zero regression terhadap 22 Vitest + 2 E2E spec lama (`production-actual-costing`, `price-recommendations`) | Regression | Existing suites |

---

### Wave 1 — Auth, RBAC, License Gating, Multi-Store & Branch Policy (P0)

#### A. Authentication (`W1-AUTH`)
| ID | Skenario | Tipe | Layer |
|---|---|---|---|
| **W1-AUTH-01** | Validasi Zod `loginSchema` (username/password valid, kosong, field hilang) | Validation | Vitest (`login-schema.test.ts`) |
| **W1-AUTH-02** | Login dengan password salah / user tidak terdaftar mengembalikan 401, toast error, tetap di `/login` | Negative | E2E (`auth-rbac-license.spec.ts`) |
| **W1-AUTH-03** | Login `admin` (1 toko) langsung redirect ke `/admin` | Happy Path | E2E |
| **W1-AUTH-04** | Login `kasir` langsung redirect ke `/checkout` | Happy Path | E2E |
| **W1-AUTH-05** | Login user dengan `0` toko (`nostore_user`) menampilkan toast error, memanggil `signOut`, cookie bersih, tidak bisa bypass `/admin` (**Bug W1-B2**) | Security | E2E |
| **W1-AUTH-06** | User sudah terautentikasi mengakses `/login` langsung di-redirect sesuai role (kecuali jika 0 toko) | Guard | Code fix + E2E |
| **W1-AUTH-07** | Response HTTP 401 paralel hanya memanggil `signOut` **1 kali** & mengosongkan `activeStoreUid` | Concurrency | Vitest (`axios-store-header.test.ts`) |

#### B. RBAC & Sidebar Visibility (`W1-RBAC`)
| ID | Skenario | Tipe | Layer |
|---|---|---|---|
| **W1-RBAC-01** | 4 role unik (`admin`, `manajer_toko`, `supervisor`, `kasir`), `ADMIN_ROLES`, `ALL_ROLES`, dan 45+ `PERMISSIONS` unik tanpa duplikat | Integrity | Vitest (`roles.test.ts`) |
| **W1-RBAC-02** | `hasRole` & `hasPermission` dengan wildcard override untuk `admin`, false untuk role/permission kosong atau tidak dikenal | Security | Vitest (`roles.test.ts`) |
| **W1-RBAC-03** | `canAccessAdmin` menolak `kasir`, menerima mixed role `["kasir", "supervisor"]` | Security | Vitest (`roles.test.ts`) |
| **W1-RBAC-04** | `kasir` mengakses `/admin` langsung diarahkan ke `/unauthorized` ("Akses Ditolak") | Security | E2E |
| **W1-RBAC-05** | Disambiguasi `isNavItemActive` (`/admin` vs `/admin/products`, `/checkout` vs `/checkout/compounding`, `/expenses` vs `/categories`, `/assets` vs `/categories`, `/reports/sales` vs `/by-category`, `/consignment` vs `/payment`, `/request-transfer` vs `/incoming`, `/stock-transfer` `?from=incoming/validations`, COA mappings, `tab=receiving`) | Navigation | Vitest (`sidebar-config.test.ts`) |
| **W1-RBAC-06** | `filterNavItems` matrix lintas role, preset (`retail`/`confectionery`/`pharmacy`), addon, `storeScope`, dan `branchPolicy` | Security | Vitest (`sidebar-config.test.ts`) |

#### C. License Gating, Prorata & Time Metrics (`W1-LIC`)
| ID | Skenario | Tipe | Layer |
|---|---|---|---|
| **W1-LIC-01** | `useLicenseStore`: normalisasi `active_addons` ke lowercase, `hasAddon`/`hasAllAddons`/`hasAnyAddon`, helper preset, `clearLicense` | Unit | Vitest (`license-store.test.ts`) |
| **W1-LIC-02** | Status `expired`/`suspended`/`not_activated` atau `can_operate: false` selalu memblokir addon & operasi; `grace_period` + `can_operate: true` diizinkan | Security | Vitest (`license-store.test.ts`) |
| **W1-LIC-03** | `calculateAddonProratePrice`: fallback, non-prorated, pure renewal, exact match, renewal + gap days (clamped 0), pure prorata (3 prioritas `daily_rate`) | Financial | Vitest (`license-pricing.test.ts`) |
| **W1-LIC-04** | `getAddonActiveDays`, `buildProrateAddonsPayload` (uppercase, filter kosong, sorted), `createProrateLookupMap` (O(1) multi-case) | Unit | Vitest (`license-pricing.test.ts`) |
| **W1-LIC-05** | `getLicenseTimeMetrics`: null, lifetime (active/suspended), expired/suspended/past expiry, grace period tanpa string `"undefined"/"null"` (**Bug W1-B3**), last-day `<24h` normalisasi `days_remaining=0 → 1`, warning `≤3 hari`, healthy + clamp progress `3–100%` | Boundary | Vitest (`license-time.test.ts`) |
| **W1-LIC-06** | `activateLicenseSchema` (min 6, max 64, trim, `instance_name` max 100) & `orderLicenseSchema` (`include_base_product` wajib `server_package_id`, `custom_days` int ≥1) | Validation | Vitest (`license-schema.test.ts`) |
| **W1-LIC-07** | `evaluateLicenseRouteAccess`: `retail` + addon `production` diizinkan di `/admin/manufacturing/production`; `pharmacy` guard memblokir `/admin/pharmacy` & `/checkout/compounding` untuk preset lain (**Bug W1-B1**) | Security | Vitest (`license-admin-guard.test.ts`) |
| **W1-LIC-08** | Login saat lisensi `expired` memunculkan `LicenseGateDialog` non-closeable; CTA membuka `/licenses`; akses langsung `/admin` redirect ke `/licenses` | Guard | E2E |
| **W1-LIC-09** | Lisensi `grace_period` mengizinkan masuk `/admin` & menampilkan rose `LicenseBanner` | Happy Path | E2E |
| **W1-LIC-10** | Switch preset `pharmacy` vs `retail` + subset addon menyinkronkan sidebar & route guard (termasuk blokir `/admin/consignment`, `/admin/pharmacy/templates`, `/admin/accounting/coa`) | Security | E2E |

#### D. Multi-Store Isolation & Branch Policy (`W1-STORE`, `W1-POL`)
| ID | Skenario | Tipe | Layer |
|---|---|---|---|
| **W1-STORE-01** | `apiClient` menyisipkan `X-Correlation-ID` & `X-Store-UID` pada endpoint store-scoped | Isolation | Vitest (`axios-store-header.test.ts`) |
| **W1-STORE-02** | `apiClient` menghapus `X-Store-UID` pada 7 `GLOBAL_API_PATTERNS`, `/auth/*`, dan override `"none"` / `""`; menghapus `Content-Type` untuk `FormData` | Isolation | Vitest (`axios-store-header.test.ts`) |
| **W1-STORE-03** | `apiClient` mengonversi absennya response menjadi `NetworkError` dan menampilkan `toast.error` untuk HTTP 403 | Error | Vitest (`axios-store-header.test.ts`) |
| **W1-STORE-04** | User multi-store (`multi_admin`) melihat `LoginStoreDialog` ("Kerja Di Mana Hari Ini?"), memilih cabang → masuk `/admin` | Happy Path | E2E |
| **W1-STORE-05** | Pindah toko via `StoreSwitcher` membalik menu `storeScope` (`Setoran ke Pusat` ↔ `Verifikasi Setoran`) & mengirim header `x-store-uid` baru | Isolation | E2E |
| **W1-POL-01** | HQ (`isCentralStore = true`) selalu `true` untuk seluruh 8 `BranchPolicyKey` walau setting diset `false` | Security | Vitest (`use-branch-policy.test.ts`) |
| **W1-POL-02** | Cabang mengevaluasi ketat `true`/`"true"` vs `false`/`"false"`/`"1"`/`""`, fallback ke `BRANCH_POLICY_DEFAULTS` | Unit | Vitest (`use-branch-policy.test.ts`) |
| **W1-POL-03** | Seluruh default `storeSettingsSchema` sinkron 100% dengan `BRANCH_POLICY_DEFAULTS` (**Bug W1-B4**) | Regression | Vitest (`use-branch-policy.test.ts`) |
| **W1-POL-04** | `manager_branch` (cabang, policy default `false`) tidak melihat menu **Pembelian** & **Stok Opname** | Policy | E2E |

#### E. Admin Backoffice Pages & Mobile (`W1-ADM`, `W1-MOB`)
| ID | Skenario | Tipe | Layer |
|---|---|---|---|
| **W1-ADM-01** | `userSchema`, `storeSchema` (preprocess `"true"/"false"/0/1`), `storeSettingsSchema` (PPN `0..100`, point ≥1, max length, enum HPP & komisi) | Validation | Vitest (3 schema test files) |
| **W1-ADM-02** | `manager_branch` membuka `/admin/stores` melihat `AccessDeniedState` | Security | E2E |
| **W1-ADM-03** | `owner_admin` membuka `/admin/stores`, `/admin/users`, `/admin/settings` (tab Kebijakan Cabang) tanpa error | Smoke | E2E |
| **W1-MOB-01** | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) pada `375×812` di `/login`, `/admin/stores`, `/admin/users`, `/admin/settings`, `/licenses` | Responsive | E2E |

---

### Wave 2 — Cash Drawer, POS Checkout, Offline Sync & Receipt Normalizer (P0 — Core Revenue)

| Kategori | ID | Skenario Detail yang Wajib Diuji |
|---|---|---|
| **Cash Drawer** | `W2-DRW-01` | Validasi Zod `openCashDrawerSchema` (saldo awal `0` valid, `null`/`-1` gagal), `cashInSchema` (min `1`), `cashOutSchema` (catatan wajib), `closeCashDrawerSchema` |
| | `W2-DRW-02` | Checkout tanpa shift aktif menampilkan warning & menolak pembayaran |
| | `W2-DRW-03` | Alur penuh: buka shift → `cash_in` → transaksi tunai → `cash_out` → tutup shift dengan selisih (kurang/pas/lebih) |
| | `W2-DRW-04` | Logout saat shift masih terbuka menampilkan peringatan bahwa shift **tidak** ditutup otomatis |
| **Cart & Pricing** | `W2-CRT-01` | `getItemWholesaleBreakdown` & `calculateItemSubtotal`: `qty < min_qty_grosir`, tepat kelipatan paket, campuran paket grosir + sisa qty normal, `totalSavings`, flag `is_grosir: false` |
| | `W2-CRT-02` | Produk `inactive` dan `is_raw_material: true` ditolak masuk keranjang; `is_jasa: true` boleh stok 0 & override harga |
| | `W2-CRT-03` | Produk reguler tidak boleh melebihi stok (`handleUpdateQty` clamp ke `item.stock`) |
| | `W2-CRT-04` | Diskon nominal & persen (`floor`), clamp maksimal = `subtotal`; PPN dinamis dari `settings-store.getTaxRate()` (verifikasi legacy `cart-store.ts`) |
| | `W2-CRT-05` | `checkout-store` merge qty, `syncCartProducts`, sanitasi `tutorial-mock-*` saat rehydrate, reset draft saat pindah toko |
| **FEFO Batch** | `W2-BTH-01` | `getSortedFefoBatches`: filter stok 0, urut ED terdekat dulu, produk tanpa ED di belakang, tie-breaker `tanggal_terima` |
| | `W2-BTH-02` | `allocateFefoBatches`: alokasi lintas 2–3 batch, `unallocatedQty` bila stok kurang, presisi desimal `toFixed(4)` |
| | `W2-BTH-03` | `deductBatchesFefo`: hapus batch habis, jaga batch sisa |
| | `W2-BTH-04` | `getBatchExpiryMeta` (`expired`, `danger`, `warning`, `safe`, `none`) & `formatShortBatchNumber` |
| **Payment & Debt** | `W2-PAY-01` | `generateCheckoutSuggestions` (strictly `> total`) & `generateDebtSuggestions` (cicilan ¼/½ + overpay) di `<50k`, `50–100k`, `>100k`, `0`/negatif |
| | `W2-PAY-02` | Bayar Tunai: kurang bayar diblok, uang pas kembalian `0`, overpay kembalian akurat |
| | `W2-PAY-03` | Bayar Kartu: jenis kartu, last 4 digit, auto-generate ref `EDC-*` bila kosong |
| | `W2-PAY-04` | Bayar Hutang: wajib pilih member, `DP (cash+card) >= grandTotal` diblok, cicilan DP sebagian menghitung `debt_amount` akurat |
| | `W2-PAY-05` | Branch policy memblokir diskon manual di cabang ketika `branch_can_apply_manual_discount = false` |
| **Hold/Recall/Shortcuts** | `W2-UX-01` | Hold transaksi, recall transaksi saat cart aktif (auto-hold cart lama), void draft konfirmasi, clear all hold list |
| | `W2-UX-02` | Keyboard shortcuts: `F1` (bayar), `F4` (reprint), `F5` (hold), `F6` (hold list), `F10` (void), `Escape` (tutup modal) |
| **Offline & Sync** | `W2-OFF-01` | Isolasi IndexedDB Dexie per toko (`POSDatabase_store-1` vs `POSDatabase_store-2`) — produk, member, antrean tidak bocor |
| | `W2-OFF-02` | **Bug W2-T2 Regression**: Transaksi offline dengan item grosir mencatat `subtotal` sesuai `calculateItemSubtotal` (sama dengan online!) |
| | `W2-OFF-03` | Mode offline/NetworkError menyimpan ke `offlineQueue` + `offlineTransactions`, mengurangi stok lokal FEFO, update `expected_cash` & `hutang` member lokal |
| | `W2-OFF-04` | Kembali online: `useSyncEngine` mengirim dengan idempotency UID, transisi `pending → synced` atau `failed` (simpan `errorMessage`), sinkronisasi `offlineDrawerActions` & `offlineDebtPayments` |
| **Receipt & Utils** | `W2-PRT-01` | `receipt-normalizer`: diskon grosir, `extractCompoundedItems` (4 alias field), fallback nama kasir/member, `normalizeCashDrawerToDepositData`, cache `localStorage` |
| | `W2-UTL-01` | `date-utils` (UTC+7 ISO, range minggu/bulan/tahun, invalid date) & `barcode-utils` (check digit EAN-13, generator SKU unik) |
| **Transactions & Mobile** | `W2-TRX-01` | `/admin/transactions` filter, detail `[id]`, reprint, void transaksi; `/checkout` responsif `375px` (`h-[100dvh]`, `pb-28 sm:pb-8`) |

---

### Wave 3 — Master Data & Katalog Multi-Toko (P1)

| Kategori | ID | Skenario Detail yang Wajib Diuji |
|---|---|---|
| **Products (`W3-PRD`)** | `W3-PRD-01` | Validasi `productSchema`: wajib `nama`, `stok ≥ 0`, `harga_beli ≥ 0`, `harga > 0` untuk `finished_good`/`jasa`, `harga = 0` diizinkan untuk `raw_material` |
| | `W3-PRD-02` | Validasi grosir (**Bug W3-B5**): `is_grosir: true` pada `finished_good` menolak `min_qty_grosir < 2` & `harga_grosir ≤ 0`; diabaikan untuk `jasa`/`raw_material` |
| | `W3-PRD-03` | Kalkulasi event-driven `useProductFormDialog`: sinkronisasi `harga_beli` ↔ `harga` ↔ `margin`, serta auto-sync `min_qty_grosir` × `harga_grosir` ↔ `harga_grosir_total` |
| | `W3-PRD-04` | Ganti tipe ke `jasa` mereset `stok`, `harga_beli`, `margin`, `is_grosir`; `raw_material` diblok saat lisensi manufaktur nonaktif |
| | `W3-PRD-05` | `CatalogMatchDialog` meneruskan `initialName` ke `ProductFormDialog` saat tambah manual (**Bug W3-B3**) & duplikat produk mengosongkan `barcode` |
| | `W3-PRD-06` | Penyesuaian stok manual (`+10` pada produk aktif) memperbarui stok tabel & filter status `archived` + `UnarchiveProductDialog` mengaktifkan kembali produk |
| | `W3-PRD-07` | Peringatan rugi rose di `StoreProductEditDialog` ketika `harga_jual < harga_beli` (**Bug W3-B9**) |
| **Catalog & Multi-Store (`W3-CAT`)** | `W3-CAT-01` | `/admin/catalog` menampilkan katalog global & duplikat produk mengosongkan barcode |
| | `W3-CAT-02` | `useProductStores` aman meng-unwrap `{ status, data }` (**Bug W3-B10**) sehingga `CatalogAssignDialog` tidak crash |
| | `W3-CAT-03` | Distribusi harga kustom (`Rp 55.000`) ke `Miset Cabang Timur` terisolasi dari HQ saat switching via `StoreSwitcher` |
| | `W3-CAT-04` | `CatalogAssignDialog` memakai `h-[88dvh] max-h-[88dvh]` (**Bug W3-B8**) |
| **Branch Policy & RBAC (`W3-POL`)** | `W3-POL-01` | `manager_branch` diblok `AccessDeniedState` pada `/admin/catalog`, `/admin/categories`, `/admin/brands`, `/admin/units` |
| | `W3-POL-02` | Default branch policy (`all false`): `#btn-tambah-produk-master` disabled, tombol `adjust-stock` disabled, `CatalogMatchDialog` menyembunyikan tombol tambah manual (**Bug W3-B2**), dan `StoreProductEditDialog` tampil mode hanya lihat |
| | `W3-POL-03` | Cabang dengan `branch_can_edit_master_data = true` & `branch_can_edit_product_price = false`: ubah status & submit hanya memanggil `toggleStatus.mutate` tanpa `PATCH /stores/:uid` (**Bug W3-B4**) |
| **Barcode (`W3-BAR`)** | `W3-BAR-01` | `escapeHtml()` mengamankan `productName`, `barcode`, `priceFormatted` pada HTML cetak stiker (`ProductBarcodeDialog.handlePrint`, **Bug W3-B7**) |
| | `W3-BAR-02` | Preview format `EAN13` untuk barcode alfanumerik (`POS-GRS-01`) otomatis fallback ke `CODE128` dan menampilkan notice `"Dialihkan ke CODE128"` |
| **Import / Export (`W3-IMP`)** | `W3-IMP-01` | Link `Unduh Template` menunjuk ke `/api/proxy/v1/template-product/download` (**Bug W3-B6**) & proxy meneruskan `Content-Disposition` |
| | `W3-IMP-02` | Upload file format tidak valid (`.pdf`) ditolak dengan pesan toast error |
| **Taxonomy (`W3-TAX`)** | `W3-TAX-01` | `categorySchema`, `brandSchema`, `unitSchema` (6 `UNIT_TYPES`, default `kuantitas`, max length 100/30, deskripsi kosong → `null`) |
| | `W3-TAX-02` | CRUD Kategori (`/admin/categories`), CRUD Brand (`/admin/brands`), redirect `/admin/catalog/units` → `/admin/units` + CRUD Satuan |
| **Suppliers & Sales (`W3-SUP`)** | `W3-SUP-01` | `supplierSchema`, `supplierSalesSchema`, `supplierSalesItemSchema` (email valid, numeric coerce `harga_estimasi ≥ 0`) |
| | `W3-SUP-02` | CRUD Supplier (`/admin/suppliers`) & daftar Sales Supplier (`/admin/sales`) |
| **Members & Points (`W3-MBR`)** | `W3-MBR-01` | `memberSchema` & `adjustPointsSchema` meng-coerce string angka (`"25"`, `"50"`), menolak `0`/negatif/catatan kosong spasi (**Bug W3-B1**) |
| | `W3-MBR-02` | Create member dengan poin awal `25`, tambah poin `+50` → saldo `75`, tolak pengurangan melebihi saldo (`200 > 75`), tombol submit disabled saat pending |
| **Mobile & Responsive (`W3-MOB`)** | `W3-MOB-01` | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) di `375×812` pada `/admin/products`, `/admin/catalog`, `/admin/members`, `/admin/suppliers`, dan `/products` |

---

### Wave 4 — Purchasing, Stock Opname, Ledger & Multi-Store Transfer (P1) — `DONE`

| Kategori | ID | Skenario Detail yang Diuji & Diverifikasi |
|---|---|---|
| **Purchase Order (`W4-PO`)** | `W4-PO-01` | `purchaseOrderHeaderSchema` (supplier & tanggal wajib, catatan kosong → `null`) & `purchaseOrderBulkItemsSchema` (min 1 item, `qty >= 1`, `harga_estimasi >= 0`) |
| | `W4-PO-02` | E2E: Create PO (`/admin/purchase/order/new`) → pilih supplier → scan/cari produk → `Proses PO` (`ordered`) → verifikasi di list → `Batalkan PO` (`cancelled`) |
| **Receiving (`W4-RCV`)** | `W4-RCV-01` | `receivingHeaderSchema` (tanpa PO wajib supplier; dengan PO supplier opsional) & `receivingItemSchema` (`batch_number`, `expired_date`, coerce numerik) |
| | `W4-RCV-02` | `receivingFinalizeSchema`: cash/DP `>0` wajib akun kas, DP kredit `> nilai_faktur` ditolak (**Bug W4-B2**), seluruh dialog Purchase memakai `dvh` |
| | `W4-RCV-03` | `useReceivingFinalizer` mempertahankan `update_harga_jual`/`harga_jual_baru`/`margin_baru` pada finalisasi draft & membersihkan state saat dilewati/ditutup (**Bug W4-B9**) |
| | `W4-RCV-04` | E2E: Create Receiving → ubah harga beli → muncul `PriceAlertDialog` → lewati update → `ReceivingFinalizeDialog` kredit → tolak DP > faktur → finalize sukses |
| **Payment & Void (`W4-PAY`)** | `W4-PAY-01` | `OUTSTANDING_RECEIVINGS` menggunakan `unpaid` bukan typo `unpauid` (**Bug W4-B1**) |
| | `W4-PAY-02` | `usePaymentSummary` meng-unwrap response envelope `{ status, data }` maupun flat JSON + fallback agregasi saat endpoint error (**Bug W4-B3**) |
| | `W4-PAY-03` | `paymentSchema`, `bulkPaymentSchema`, & `voidPaymentSchema` (`.trim()` menolak alasan kosong/spasi) |
| | `W4-PAY-04` | E2E: Buka `/admin/purchase/payment/new?receiving_uid=rec-1` → `DebtSummary` tampil `350.000` → blok overpayment `500.000` → bayar parsial `150.000` → void dengan alasan → verifikasi toast |
| **Purchase Return (`W4-RET`)** | `W4-RET-01` | `purchaseReturnHeaderSchema`, `purchaseReturnBulkItemsSchema`, & `returnFinalizeSchema` (`refund` wajib kas, `credit` wajib faktur, overflow kredit wajib kas) |
| | `W4-RET-02` | `draftReturnObj` dimemoize & ref guard mencegah reset form saat re-render (**Bug W4-B4**); invalidasi cache memakai `queryKeys.purchase.returnDetail` |
| | `W4-RET-03` | E2E: `/admin/purchase/return/new` → pilih faktur `RCV-202612-001` → tabel item returnable terisi akurat |
| **Stock Opname (`W4-OPN`)** | `W4-OPN-01` | `opnameHeaderSchema` & `adjustmentSchema` menolak spasi kosong (`.trim()`) & perubahan stok `0` (**Bug W4-B6**) |
| | `W4-OPN-02` | `OpnameItemsPage` mengunci status non-draft (`completed`) & menolak akses tanpa izin / kebijakan cabang; `OpnameDetailPage` menyembunyikan tombol Edit & Finalisasi |
| | `W4-OPN-03` | E2E: Buat Opname manual → scan `POS-GRS-01` → finalisasi → verifikasi status selesai |
| **Stock Ledger (`W4-LDG`)** | `W4-LDG-01` | E2E: Setelah finalisasi Opname, mutasi tipe `Opname` muncul di `/admin/inventory/stock-ledger` |
| **Request Transfer (`W4-REQ`)** | `W4-REQ-01` | `requestTransferSchema` menolak daftar item dengan seluruh `kuantitas: 0` & mengubah `"null"` → `null` (**Bug W4-B7**) |
| | `W4-REQ-02` | `RequestTransferListPage` hanya mengaktifkan query `outgoing`/`incoming` sesuai `mode`; halaman create & incoming detail dijaga `manage_request_transfers` |
| | `W4-REQ-03` | E2E: Buat request transfer → buka `/admin/request-transfer/incoming` → detail `Stok Cukup` → `Kirim Transfer Stok` membuat draft transfer |
| **Stock Transfer (`W4-TRF`)** | `W4-TRF-01` | `calculateConsignmentPricing`: `cut_revenue` vs `markup_price`, `percentage` vs `fixed`, komisi `0`, clamp negatif/overflow, qty desimal |
| | `W4-TRF-02` | `transferItemSchema` membatasi komisi persentase `<= 100%`; `TransferCreatePage` mengunci non-draft edit, tanpa izin `manage_stock_transfers`, dan self-transfer (**Bug W4-B8**) |
| | `W4-TRF-03` | `ReceivingConfirmDialog` memakai form id unik, blok Enter double-submit saat loading, & tetap terbuka saat `onConfirm` mengembalikan `false` (**Bug W4-B10**) |
| | `W4-TRF-04` | E2E lintas 2 sesi (`multi_admin` HQ & `manager_branch` Cabang): buat transfer `konsinyasi_internal` (5 pcs) → `Kirim / Finalize Transfer` → cabang terima selisih (`3/5`) → `Menunggu Validasi` → HQ validasi → `Selesai` |
| **Branch Policies (`W4-POL`)** | `W4-POL-01` | `branch_can_direct_purchase = false` memblokir tombol list & URL langsung `/order/new`, `/receiving/new` (**Bug W4-B5**) |
| | `W4-POL-02` | `branch_can_stock_opname = false` memblokir tombol `#btn-new-opname` & URL langsung `/stock-opname/[id]/items` (**Bug W4-B6**) |
| **Mobile & Responsive (`W4-MOB`)** | `W4-MOB-01` | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) di `375×812` pada `/admin/purchase/order`, `/admin/request-transfer/incoming/detail`, dan `/admin/inventory/stock-transfer` |

---

### Wave 5 — Keuangan, Kas, Pengeluaran, Hutang, Konsinyasi & Setoran Cabang (P1) — `DONE`

| Kategori | ID | Skenario Detail yang Diuji & Diverifikasi |
|---|---|---|
| **Cash & Ledger (`W5-CSH`)** | `W5-CSH-01` | `ledger-helpers-and-schemas.test.ts`: `getMovementDirection` positif=debit/negatif=kredit; seluruh kategori badge termasuk **W5-B1 / W5-T4** (`store_remittance_uid` saja → `"Setoran Toko"` bukan `"Transfer"`); `.trim()` pada `cashAccountSchema.nama` (**W5-B2**) |
| | `W5-CSH-02` | E2E (`finance-cash-debts.spec.ts`): tampil `"Setoran Toko"` di buku kas, buat akun kas `"Kas Cabang Kecil"`, validasi transfer akun sama (`"Akun kas asal dan tujuan tidak boleh sama"`), transfer antar akun ke `Bank BCA Operasional` |
| **Expenses (`W5-EXP`)** | `W5-EXP-01` | `expenses-schemas-and-guards.test.tsx`: `expenseCategorySchema` `.trim()` & wajib `hari_jatuh_tempo` saat `is_recurring: true`, `expenseSchema` `z.coerce.number()` (**W5-B3**); guard `AccessDeniedState` pada `Expenses` & `ExpenseCategories` |
| | `W5-EXP-02` | E2E (`finance-cash-debts.spec.ts`): validasi tanggal jatuh tempo pada kategori rutin `"Internet Kantor"`, simpan kategori, buka `/admin/expenses` dengan panel `UpcomingExpenses` (`tanggal_jatuh_tempo` valid), buat pengeluaran `"Beli Tinta Sablon E2E"` |
| **Debts (`W5-DBT`)** | `W5-DBT-01` | `debts-void-and-guards.test.tsx`: `voidPaymentSchema` menolak spasi kosong & melakukan `.trim()` (**W5-B4**); `SupplierDebtsDetailPage` menyembunyikan `Bayar` / `Pelunasan Sekaligus` & menonaktifkan seluruh checkbox tanpa `manage_purchase` (**W5-B5**) |
| | `W5-DBT-02` | E2E (`finance-cash-debts.spec.ts`): void `MPAY-001` menolak spasi kosong lalu sukses dengan alasan valid; pelunasan sekaligus (`BulkPayDebtDialog`) pada `/admin/debts/sales/sup-1` |
| **Consignment (`W5-CSG`)** | `W5-CSG-01` | `consignment-schemas-and-guards.test.tsx`: `z.coerce.number()` & validasi `tanggal_jatuh_tempo >= tanggal_terima` (**W5-B6**); guard `AccessDeniedState` & kunci non-draft (**W5-B7**) |
| | `W5-CSG-02` | E2E (`consignment-remittance.spec.ts`): load `/admin/consignment/create`, buka modal pelunasan `CNS-202612-001`, pilih `Kas Utama`, uji `FormNumberInput` clamp overpayment (`200000` → `120.000`), bayar & tutup sesi menjadi `Lunas` |
| **Remittance (`W5-RMT`)** | `W5-RMT-01` | `remittance-utils-and-guards.test.tsx`: kalkulasi `omzet`, `wajibSetor`, `komisi` (`max(0, subtotal - pasok)`), `calculateSelectedItemsSummary`, `.trim()` `rejectRemittanceSchema.alasan` (**W5-B9**), guard `AccessDeniedState` (**W5-B8**) |
| | `W5-RMT-02` | E2E lintas 2 browser context (`consignment-remittance.spec.ts`): `manager_branch` mengajukan setoran `/admin/remittance` (`TRX-CBG-001` + `Kas Utama` + ref) → `owner_admin` HQ memverifikasi via tombol `Terima` → `Verifikasi & Terima Dana` di `/admin/remittance/verify` |
| **RBAC & Guard (`W5-POL`)** | `W5-POL-01` | E2E (`consignment-remittance.spec.ts`): akses URL langsung `operator_prod` ke `/admin/cash-accounts`, `/admin/expenses`, `/admin/consignment`, `/admin/remittance`, dan `/admin/remittance/verify` semuanya menampilkan `Akses Ditolak` |
| **Mobile & Responsive (`W5-MOB`)** | `W5-MOB-01` | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) di `375×812` pada `/admin/cash-accounts`, `/admin/expenses`, `/admin/debts/sales/[supplier_uid]`, `/admin/consignment/payment`, `/admin/remittance`, dan `/admin/remittance/verify`; seluruh modal dimigrasi ke `dvh` (**W5-B4/B6/B10**) |

---

### Wave 6 — Akuntansi (ERP), Aset, Laporan, Dashboard & Audit Log (P2) — `DONE`

| Kategori | ID | Skenario Detail yang Diuji & Diverifikasi |
|---|---|---|
| **COA (`W6-COA`)** | `W6-COA-01` | `accounting-schemas-and-utils.test.ts`: validasi `coaSchema` (`.trim()`, field wajib) & `isPostable: null` agar akun induk non-postable bisa dipilih tanpa self/descendant cycle (**W6-B1**) |
| | `W6-COA-02` | E2E (`accounting-assets.spec.ts`): `/admin/accounting/coa` → buka Tambah Akun → pilih induk non-postable `Aset Lancar` di `#coa-picker-dialog-content` → simpan `1-1150 Kas Kecil Operasional` |
| **Manual Journal (`W6-JRN`)** | `W6-JRN-01` | `accounting-schemas-and-utils.test.ts`: `manualJournalSchema` min 2 baris, larang Debit+Kredit 1 baris, `.trim()` deskripsi, `draft` boleh tidak seimbang, `posted` wajib `\|debit - kredit\| <= 0.01` & total `> 0` (**W6-B2**) |
| | `W6-JRN-02` | `accounting-guards-and-detail.test.tsx`: `BalanceSheetDetail` merender badge rose `Voided:` & menyembunyikan tombol edit/void tanpa izin `manage_manual_journals`; E2E memverifikasi `Voided: MJ-VOID-001` |
| **Balance Sheet (`W6-BSL`)** | `W6-BSL-01` | `accounting-schemas-and-utils.test.ts`: `getItemSubtotal` bebas double-count & `formatPortion` mengembalikan `"0%"` saat `parentAmount === 0` (**W6-B4**) |
| | `W6-BSL-02` | E2E (`accounting-assets.spec.ts`): `/admin/accounting/balance-sheet` menampilkan `Neraca Seimbang (Balanced)` & tabel `Kas Utama`, bebas horizontal overflow di `375×812` |
| **General Ledger & Unbalanced (`W6-GLR`)** | `W6-GLR-01` | E2E (`accounting-assets.spec.ts`): `/admin/accounting/general-ledger` memuat `Penjualan Harian POS`; `/admin/accounting/unbalanced` menampilkan `Selisih Impor Saldo Awal` + tombol `Seimbangkan` ter-gate izin (**W6-B3**) |
| **COA Mapping (`W6-MAP`)** | `W6-MAP-01` | `accounting-schemas-and-utils.test.ts`: `counterpartMappingSchema` `.trim()` & integritas mapping key preservation (`hasOwnProperty`), label standar `"Simpan Perubahan"` (**W6-B4**) |
| **Assets (`W6-AST`)** | `W6-AST-01` | `assets-schemas-and-guards.test.tsx`: `.trim()` `assetSchema`/`assetCategorySchema`, blok `nilai_residu >= harga_perolehan`, blok CoA aset = akumulasi, invalidasi cache `reports`/`assetCategories`/`cashAccounts`, guard `AccessDeniedState` (**W6-B5/B6**) |
| | `W6-AST-02` | E2E (`accounting-assets.spec.ts`): buat kategori `"Kendaraan Niaga"` di `/admin/assets/categories`, verifikasi error inline residu `>=` harga perolehan saat tambah aset di `/admin/assets`, & cek mobile `375×812` |
| **Reports (`W6-RPT`)** | `W6-RPT-01` | `reports-guards-and-math.test.tsx`: `isInvalidDateRange`, null-safe persentase & total `0%`, guard `AccessDeniedState` tanpa flash saat `useSession().status === "loading"` (**W6-B7/B8/B12**) |
| | `W6-RPT-02` | E2E (`reports-audit-dashboard.spec.ts`): redirect `/admin/reports` → `/admin/reports/laba-rugi` (`TRX-LR-001`), `sales` (`TRX-RPT-001`), `sales/by-category` (`Minuman`), `pembelian` (`INV-SEED-001`), `pengeluaran` (`Sablon Batch Awal`) |
| **Central Consolidated (`W6-CTR`)** | `W6-CTR-01` | E2E (`reports-audit-dashboard.spec.ts`): HQ `owner_admin` membuka `/admin/reports/central`, toggle `Breakdown Cabang: ON`, pindah tab `stores` (`Miset Cabang Timur`); `manager_branch` diblok `Akses Ditolak` (**W6-B7/B12**) |
| **Audit Log (`W6-AUD`)** | `W6-AUD-01` | `audit-inspector-and-guards.test.tsx`: `toPlainRecord` aman untuk JSON korup/null, null-safe diff & clipboard `try/catch`, guard `AccessDeniedState` (**W6-B10**) |
| | `W6-AUD-02` | E2E (`reports-audit-dashboard.spec.ts`): `/admin/audit` memuat `Memperbarui harga produk Air Mineral Dus 600ml`, buka `#audit-inspector-dialog`, cek tab diff (`48.000` → `50.000`) & JSON (`update_product`), cek mobile `375×812` |
| **Dashboard (`W6-DSH`)** | `W6-DSH-01` | `dashboard-guards-and-charts.test.tsx`: `RevenueChart` menampilkan empty state (tanpa data demo `40000`), `RecentOrdersTable` null-safe `items`, `StatMiniCards` format negatif rose, guard akses (**W6-B9**) |
| **RBAC & Guard (`W6-POL`)** | `W6-POL-01` | E2E: `operator_prod` diblok `Akses Ditolak` di `/admin/accounting/{balance-sheet,general-ledger,unbalanced,journals}`, `/admin/assets{,/categories}`, `/admin/reports/sales/by-category`, dan `/admin/audit`; `manager_branch` diblok di `/admin/reports/central` |
| **Mobile & Responsive (`W6-MOB`)** | `W6-MOB-01` | Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) di `375×812` pada `/admin/accounting/balance-sheet`, `/admin/assets`, laporan single-store, dan di dalam `#audit-inspector-dialog`; seluruh modal dimigrasi ke `dvh` (**W6-B11**) |

---

### Wave 7 — Preset Khusus Apotek/Farmasi & Regresi Manufaktur/Pricing (P2) — `DONE`

| Kategori | ID | Skenario Detail yang Diuji & Diverifikasi |
|---|---|---|
| **Pharmacy Calc & Schemas (`W7-PHR`)** | `W7-PHR-01` | `pharmacy-calc-and-schemas.test.ts`: `formatDosisKalkulasi` (desimal, trim `.00`, `0`, negatif, `NaN`/`Infinity`, default satuan); `.trim()`, `.finite()`, tanggal `YYYY-MM-DD`, `z.preprocess` `""`/`null`/`0`, refine duplikat, & `templateFormSchema` (**W7-B4/B6**) |
| | `W7-PHR-02` | E2E (`pharmacy-compounding.spec.ts`): CRUD Master Template (`/admin/pharmacy/templates` → `/create` → barcode `MED-PCT-500` → simpan `"Puyer Batuk E2E"` → hapus via `ConfirmDialog`) |
| **Compounding & Clinical Safety (`W7-CMP`)** | `W7-CMP-01` | `pharmacy-store-and-guards.test.tsx`: `usePharmacyCheckoutStore` CRUD + `setCompoundedItems` (`sessionStorage`); `useCompoundingForm` saat unlocked & `jumlah_kemasan` `10 → 20` menghitung ulang `base_kuantitas: 0.25` & `"0.25 tab/kemasan"` (**W7-B2/B3/B4**) |
| | `W7-CMP-02` | E2E (`pharmacy-compounding.spec.ts`): `/checkout/compounding/create?templateId=tmpl-puyer-1` → unlock `Kustomisasi Formula` → ubah ke `20` (`0.25 tab/kemasan`) → masukkan keranjang → Hold (`F5`) & Recall (`F6`) menjaga racikan → bayar tunai (`Uang Pas` → `SELESAI & CETAK`) → struk `[RACIKAN] Puyer Demam Anak` → tampil di `/admin/pharmacy/history` |
| **Batches & Expiry (`W7-BTH`)** | `W7-BTH-01` | Perhitungan kalender lokal `YYYY-MM-DD` (mencegah off-by-one UTC) di `BatchBadge` & `getBatchExpiryMeta`, tampilkan stok di seluruh varian badge, reset `localBatches` saat ganti produk (**W7-B6**) |
| **Multi-Satuan (`W7-UNT`)** | `W7-UNT-01` | `UnitConversionDialog`: ganti native `confirm()` ke `ConfirmDialog`, pertahankan harga `0`, hapus duplikat `refetch()`, guard `isPending` (**W7-B6**) |
| **Receipt XSS (`W7-PRT`)** | `W7-PRT-01` | `pharmacy-calc-and-schemas.test.ts`: `ReceiptFormatter58` `escapeHtml()` mengescape `<script>`, `<img onerror>`, `&`, `"`, `'` pada field racikan & umum; `TransactionPrintReceipt` memakai `extractCompoundedItems` (**W7-B1**) |
| **Manufacturing BOM (`W7-BOM`)** | `W7-BOM-01` | `bom-and-production-guards.test.tsx`: `CopyBomDialog` membungkus `<FormProvider>` sehingga input desimal Indonesia `"1,5"` mengirim `ratio: 1.5`; `ProductBomEditor` menyembunyikan tombol tulis tanpa `manage_production`; hapus fallback `"kain_utama"` (**W7-B8/B10/B12**) |
| **Production Regression (`W7-PRD`)** | `W7-PRD-01` | `bom-and-production-guards.test.tsx`: validasi urutan tanggal `tanggal_selesai >= tanggal_mulai`, `.finite()`, clamping `calculateProductionSummary`; preservasi biaya batch saat edit non-finance (**W7-B9/B12**); invalidasi cache pricing (**W7-B11**) |
| | `W7-PRD-02` | E2E regresi (`production-actual-costing.spec.ts`): **3/3 lulus** (admin sembunyikan BOM, reject & potong kas, operator tanpa izin kas, stok kurang → draft & redirect + mobile `375px`) |
| **Pricing Regression (`W7-PRC`)** | `W7-PRC-01` | `pricing-error-and-guards.test.tsx`: `calculateFinalPricePreview` clamp `Infinity`/`NaN`, `ProductPricingWorkspace` render error fallback bukan skeleton tak terbatas, guard loading tanpa flash (**W7-B10/B11/B12**) |
| | `W7-PRC-02` | E2E regresi (`price-recommendations.spec.ts`): **3/3 lulus** (sidebar & auto-save mapping, Radar → hitung massal → detail 90 hari → apply harga → tren, guard read-only + mobile `375px`) |
| **Legacy Routes (`W7-LEG`)** | `W7-LEG-01` | E2E (`pharmacy-compounding.spec.ts`): `/admin/inventory/production/new?copyFrom=prd-seed-1` meneruskan `?copyFrom=` & `/admin/inventory/production/prd-seed-1` redirect ke rute kanonik; `sidebar-config.ts` dibersihkan + `getNavTitle` rute BOM (**W7-B13**) |
| **Preset & RBAC (`W7-POL`)** | `W7-POL-01` | E2E: preset `retail` diarahkan keluar dari `/admin/pharmacy/templates` ke `/admin` oleh `LicenseAdminGuard`; `pharmacy` + `operator_prod` diblok `Akses Ditolak` di `/admin/pharmacy/templates` & `/history`; `CheckoutCompoundingListView` bebas flash saat loading (**W7-B5**) |
| **Mobile & Responsive (`W7-MOB`)** | `W7-MOB-01` | E2E (`pharmacy-compounding.spec.ts`): zero horizontal overflow (`scrollWidth <= innerWidth + 2`) di `375×812` pada `/admin/pharmacy/templates`, `/admin/pharmacy/history`, dan `/checkout/compounding/create`; `min-h-[100dvh]` / `dvh` / `pb-28` & `Escape` `stopPropagation()` (**W7-B7**) |
| **Catatan UX Minor (`W7-NOTE`)** | `W7-NOTE-01` | **Fixed:** Subtitle dialog `Proses Pembayaran` (`payment-dialog.tsx`) kini menjumlahkan `cartList.length + compoundedItems.length` (saat preset `pharmacy`). |

---

## 5. Standar Kualitas, CI Gate & Perintah Eksekusi

### Definition of Done (DoD) per Wave
1. **Type Check:** `bun x tsc --noEmit` — **0 error**.
2. **Lint:** `bun run lint` — **0 error** (patuh `AGENTS.md`: tanpa `any`, tanpa unused variable/import, tanpa synchronous `setState` di `useEffect`).
3. **Unit Tests (Vitest):** `bun run test` — **100% pass**.
4. **E2E Tests (Playwright):** `bun run test:e2e` — **100% pass**.
5. **Responsive Check:** `scrollWidth <= innerWidth + 2` di `375×812`, area sentuh `36–44px`, `h-[100dvh]`, dan `pb-28 sm:pb-8`.

---

## 6. Living QA Tracker

| Wave | Fokus Modul | Prioritas | Vitest Files | Spec E2E | Status |
|---|---|---|---|---|---|
| **Wave 0** | Test Infrastructure & Modular Mock API | P0 | `vitest.config.mts`, `src/test/setup.ts`, `fake-indexeddb` | `e2e/mock-api/*`, `e2e/fixtures/auth.ts` | `[x] Done` |
| **Wave 1** | Auth, RBAC, License, Multi-Store & Branch Policy | P0 | 19 file (87 tests) | `auth-rbac-license.spec.ts` (6/6 passed) | `[x] Done` |
| **Wave 2** | Cash Drawer, POS Checkout, Offline Sync & Printer | P0 | 29 file (128 tests) | `cash-drawer.spec.ts`, `checkout-pos.spec.ts` (6/6 passed) | `[x] Done` |
| **Wave 3** | Master Data & Katalog Multi-Toko | P1 | 35 file (153 tests) | `master-catalog.spec.ts` (5/5 passed) | `[x] Done` |
| **Wave 4** | Purchasing, Stock Opname, Ledger & Transfer | P1 | 40 file (181 tests) | `purchasing-flow.spec.ts` (4/4), `inventory-transfer-flow.spec.ts` (3/3), + regresi W1 `auth-rbac-license.spec.ts` (6/6) | `[x] Done` |
| **Wave 5** | Cash Accounts, Expenses, Debts, Consignment & Remittance | P1 | 45 file (198 tests) | `finance-cash-debts.spec.ts` (3/3), `consignment-remittance.spec.ts` (3/3) | `[x] Done` |
| **Wave 6** | Accounting (ERP), Assets, Reports, Dashboard & Audit Log | P2 | 51 file (217 tests) | `accounting-assets.spec.ts` (3/3), `reports-audit-dashboard.spec.ts` (3/3) | `[x] Done` |
| **Wave 7** | Pharmacy Preset & Regression (Manufacturing/Pricing) | P2 | 55 file (229 tests) | `pharmacy-compounding.spec.ts` (4/4), `production-actual-costing.spec.ts` (3/3), `price-recommendations.spec.ts` (3/3) | `[x] Done` |
