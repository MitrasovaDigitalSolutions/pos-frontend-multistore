export interface CoaMappingGroupMeta {
    id: string;
    label: string;
    description: string;
    iconName:
        | "ShoppingBag"
        | "Package"
        | "Undo2"
        | "ArrowLeftRight"
        | "Factory"
        | "Handshake"
        | "Wallet"
        | "Landmark"
        | "CreditCard"
        | "Receipt"
        | "Users"
        | "Building2"
        | "Coins";
}

export interface CoaSlotMeta {
    label: string;
    description: string;
}

export const COA_MAPPING_GROUPS: CoaMappingGroupMeta[] = [
    {
        id: "sale",
        label: "Penjualan",
        description:
            "Pemetaan akun untuk transaksi kasir, pendapatan, HPP, diskon/pajak, persediaan, serta komisi konsinyasi internal.",
        iconName: "ShoppingBag",
    },
    {
        id: "stock_receiving",
        label: "Penerimaan Barang",
        description:
            "Pemetaan akun untuk penambahan persediaan dan hutang usaha dari penerimaan supplier.",
        iconName: "Package",
    },
    {
        id: "purchase_return",
        label: "Retur Pembelian",
        description:
            "Pemetaan akun untuk pengurangan hutang usaha, nilai persediaan, serta pengembalian dana kas/bank dari retur supplier.",
        iconName: "Undo2",
    },
    {
        id: "stock_movement",
        label: "Penyesuaian & Mutasi Stok",
        description:
            "Pemetaan akun untuk penyesuaian nilai persediaan fisik, selisih stok, dan barang dalam perjalanan antartoko.",
        iconName: "ArrowLeftRight",
    },
    {
        id: "production",
        label: "Produksi & Manufaktur",
        description:
            "Pemetaan akun untuk persediaan produksi, selisih pembulatan biaya produksi, dan beban kerugian barang reject.",
        iconName: "Factory",
    },
    {
        id: "consignment",
        label: "Konsinyasi Supplier",
        description:
            "Pemetaan akun kewajiban hutang konsinyasi yang timbul saat barang titipan supplier terjual.",
        iconName: "Handshake",
    },
    {
        id: "consignment_payment",
        label: "Pembayaran Konsinyasi",
        description:
            "Pemetaan akun pelunasan hutang konsinyasi kepada supplier melalui kas atau transfer bank.",
        iconName: "Wallet",
    },
    {
        id: "store_remittance",
        label: "Setoran Cabang ke Pusat",
        description:
            "Pemetaan akun penyelesaian titipan kas penjualan dari toko cabang ke toko pusat.",
        iconName: "Landmark",
    },
    {
        id: "supplier_payment",
        label: "Pembayaran Supplier",
        description:
            "Pemetaan akun pelunasan hutang pembelian kepada supplier melalui kas atau transfer bank.",
        iconName: "CreditCard",
    },
    {
        id: "expense",
        label: "Pengeluaran Operasional",
        description:
            "Pemetaan akun beban operasional dan pengeluaran biaya langsung dari kas atau bank.",
        iconName: "Receipt",
    },
    {
        id: "member_payment",
        label: "Pembayaran Piutang Member",
        description:
            "Pemetaan akun pelunasan piutang pelanggan ketika member mencicil atau melunasi tagihan tempo.",
        iconName: "Users",
    },
    {
        id: "cash_ledger",
        label: "Buku Kas & Bank",
        description:
            "Pemetaan akun kas, bank, serta selisih kurang atau lebih kas untuk penyesuaian dana kasir manual.",
        iconName: "Building2",
    },
    {
        id: "equity",
        label: "Ekuitas & Modal",
        description:
            "Pemetaan akun ekuitas untuk pencatatan modal, laba ditahan, dan akumulasi SHU tahun sebelumnya.",
        iconName: "Coins",
    },
];

export const COA_SLOT_META: Record<string, CoaSlotMeta> = {
    // ── Penjualan (sale) ──
    sale_cash: {
        label: "Kas (Tunai)",
        description:
            "Menampung pembayaran tunai dari transaksi penjualan di kasir.",
    },
    sale_card: {
        label: "Bank (Non-Tunai / Kartu)",
        description:
            "Menampung pembayaran kartu debit/kredit, transfer, atau QRIS dari transaksi penjualan.",
    },
    sale_receivable: {
        label: "Piutang Usaha",
        description:
            "Mencatat piutang pelanggan pada transaksi penjualan non-tunai (tempo).",
    },
    sale_revenue: {
        label: "Pendapatan Penjualan",
        description:
            "Mencatat nilai pendapatan kotor dari penjualan produk.",
    },
    sale_residual: {
        label: "Diskon Penjualan",
        description:
            "Menampung potongan harga, diskon penjualan, atau selisih pembulatan transaksi.",
    },
    sale_vat: {
        label: "Pajak Penjualan (PPN Keluaran)",
        description:
            "Mencatat kewajiban Pajak Pertambahan Nilai (PPN) yang dipungut dari transaksi penjualan.",
    },
    sale_cogs: {
        label: "Harga Pokok Penjualan (HPP)",
        description:
            "Mencatat beban biaya pokok atas barang yang terjual kepada pelanggan.",
    },
    sale_inventory: {
        label: "Persediaan Barang Dagangan",
        description:
            "Mencatat nilai persediaan barang dagang yang berkurang akibat transaksi penjualan.",
    },
    sale_internal_consignment_payable: {
        label: "Hutang Titipan Kas Pusat",
        description:
            "Mencatat kewajiban cabang atas hasil penjualan barang titipan dari toko pusat yang belum disetor.",
    },
    sale_internal_consignment_fee: {
        label: "Pendapatan Komisi Toko",
        description:
            "Mencatat pendapatan komisi toko cabang atas penjualan barang konsinyasi internal pusat.",
    },

    // ── Penerimaan Barang (stock_receiving) ──
    receiving_inventory: {
        label: "Persediaan Barang Dagangan",
        description:
            "Persediaan barang dagang yang bertambah saat barang diterima dari supplier.",
    },
    receiving_ap: {
        label: "Hutang Usaha (Supplier)",
        description:
            "Hutang usaha yang timbul saat menerima barang secara tempo dari supplier.",
    },

    // ── Retur Pembelian (purchase_return) ──
    return_ap: {
        label: "Hutang Usaha (Supplier)",
        description:
            "Hutang usaha yang berkurang akibat retur pembelian barang ke supplier.",
    },
    return_inventory: {
        label: "Persediaan Barang Dagangan",
        description:
            "Persediaan barang dagang yang berkurang akibat retur barang ke supplier.",
    },
    return_cash: {
        label: "Kas (Tunai)",
        description:
            "Kas tunai yang bertambah saat supplier mengembalikan dana retur pembelian secara tunai.",
    },
    return_bank: {
        label: "Bank",
        description:
            "Rekening bank yang bertambah saat supplier mengembalikan dana retur pembelian via transfer.",
    },

    // ── Penyesuaian & Mutasi Stok (stock_movement) ──
    movement_inventory: {
        label: "Persediaan Barang Dagangan",
        description:
            "Menampung nilai persediaan barang dagang yang disesuaikan dalam penyesuaian atau mutasi stok.",
    },
    movement_surplus: {
        label: "Pendapatan Selisih Persediaan",
        description:
            "Mencatat pendapatan dari selisih lebih persediaan saat dilakukan penyesuaian stok fisik.",
    },
    movement_loss: {
        label: "Beban Selisih Persediaan",
        description:
            "Mencatat beban dari selisih kurang (kerugian) persediaan saat dilakukan penyesuaian stok fisik.",
    },
    movement_intransit: {
        label: "Mutasi Stok Antartoko (In-Transit)",
        description:
            "Menampung sementara nilai persediaan yang sedang dalam proses pengiriman transfer antartoko.",
    },

    // ── Produksi & Manufaktur (production) ──
    production_inventory: {
        label: "Persediaan Produksi",
        description:
            "Menampung mutasi nilai persediaan bahan baku yang terpakai dan barang jadi hasil produksi.",
    },
    production_rounding_gain: {
        label: "Pendapatan Selisih Pembulatan Produksi",
        description:
            "Mencatat selisih lebih akibat pembulatan alokasi HPP per unit pada batch produksi.",
    },
    production_rounding_loss: {
        label: "Beban Selisih Pembulatan Produksi",
        description:
            "Mencatat selisih kurang akibat pembulatan alokasi HPP per unit pada batch produksi.",
    },
    production_reject_loss: {
        label: "Beban Kerugian Reject Produksi",
        description:
            "Mencatat kerugian atas unit barang cacat (reject) agar tidak membebani HPP stok barang bagus.",
    },

    // ── Konsinyasi Supplier (consignment) ──
    sale_consignment_ap: {
        label: "Hutang Konsinyasi",
        description:
            "Mencatat kewajiban kepada pemilik barang (supplier) atas barang konsinyasi yang laku terjual.",
    },

    // ── Pembayaran Konsinyasi (consignment_payment) ──
    consignment_payment_ap: {
        label: "Hutang Konsinyasi",
        description:
            "Kewajiban hutang konsinyasi yang berkurang saat dilakukan pembayaran ke supplier.",
    },
    consignment_payment_cash: {
        label: "Kas (Tunai)",
        description:
            "Kas tunai yang berkurang untuk membayar setoran barang konsinyasi ke supplier.",
    },
    consignment_payment_bank: {
        label: "Bank",
        description:
            "Rekening bank yang berkurang untuk membayar setoran barang konsinyasi via transfer.",
    },

    // ── Setoran Cabang ke Pusat (store_remittance) ──
    remittance_payable: {
        label: "Hutang Titipan Kas Pusat",
        description:
            "Kewajiban titipan kas pusat di toko cabang yang berkurang saat setoran diverifikasi.",
    },
    remittance_cash: {
        label: "Kas (Tunai)",
        description:
            "Akun kas tunai yang digunakan dalam proses penyetoran dan penerimaan setoran antartoko.",
    },
    remittance_bank: {
        label: "Bank",
        description:
            "Akun bank yang digunakan dalam proses transfer penyetoran dan penerimaan setoran antartoko.",
    },
    remittance_central_revenue: {
        label: "Pendapatan Penjualan Pusat",
        description:
            "Akun pendapatan penjualan yang diakui toko pusat saat menerima setoran hasil jual dari cabang.",
    },

    // ── Pembayaran Supplier (supplier_payment) ──
    payment_ap: {
        label: "Hutang Usaha (Supplier)",
        description:
            "Hutang usaha yang berkurang saat melakukan pelunasan pembelian ke supplier.",
    },
    payment_cash: {
        label: "Kas (Tunai)",
        description:
            "Kas tunai yang berkurang untuk membayar hutang supplier.",
    },
    payment_bank: {
        label: "Bank",
        description:
            "Rekening bank yang berkurang untuk membayar hutang supplier via transfer.",
    },

    // ── Pengeluaran Operasional (expense) ──
    expense_account: {
        label: "Beban Operasional",
        description:
            "Akun beban/biaya default saat mencatat pengeluaran operasional (listrik, gaji, air, dsb.).",
    },
    expense_cash: {
        label: "Kas (Tunai)",
        description:
            "Kas tunai yang berkurang untuk membayar pengeluaran operasional.",
    },
    expense_bank: {
        label: "Bank",
        description:
            "Rekening bank yang berkurang untuk membayar pengeluaran operasional via transfer.",
    },

    // ── Pembayaran Piutang Member (member_payment) ──
    memberpayment_receivable: {
        label: "Piutang Usaha",
        description:
            "Piutang usaha yang berkurang saat member mencicil atau melunasi tagihan.",
    },
    memberpayment_cash: {
        label: "Kas (Tunai)",
        description:
            "Kas tunai yang bertambah saat member membayar atau melunasi piutang secara tunai.",
    },
    memberpayment_bank: {
        label: "Bank",
        description:
            "Rekening bank yang bertambah saat member membayar atau melunasi piutang via transfer.",
    },

    // ── Buku Kas & Bank (cash_ledger) ──
    cashledger_cash: {
        label: "Kas (Tunai)",
        description:
            "Akun kas tunai untuk mutasi kas masuk/keluar atau pemindahan dana manual.",
    },
    cashledger_bank: {
        label: "Bank",
        description:
            "Akun bank untuk mutasi kas masuk/keluar atau pemindahan dana manual.",
    },
    cashledger_shortage: {
        label: "Beban Kekurangan Kas",
        description:
            "Mencatat beban selisih kurang (kekurangan) kas saat penyesuaian dana kasir.",
    },
    cashledger_overage: {
        label: "Pendapatan Selisih Kas",
        description:
            "Mencatat pendapatan selisih lebih (kelebihan) kas saat penyesuaian dana kasir.",
    },

    // ── Ekuitas & Modal (equity) ──
    shu_prior_years: {
        label: "SHU Tahun Lalu (Laba Ditahan)",
        description:
            "Menampung akumulasi sisa hasil usaha atau laba ditahan dari tahun-tahun buku sebelumnya.",
    },
};

function toTitleCaseFromSnake(value: string): string {
    return value
        .split("_")
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export function getCoaSlotMeta(slot: string): CoaSlotMeta {
    return (
        COA_SLOT_META[slot] ?? {
            label: toTitleCaseFromSnake(slot),
            description: "Pemetaan akun untuk transaksi terkait.",
        }
    );
}

export function formatFallbackGroupLabel(transactionType: string): string {
    return toTitleCaseFromSnake(transactionType);
}
