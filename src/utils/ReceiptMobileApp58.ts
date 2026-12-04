import type {
    FlutterPaymentRowPayload,
    FlutterSaleCompoundedPayload,
    FlutterSaleReceiptItemPayload,
    FlutterSaleReceiptPayload,
    NormalizedCompoundedItem,
    NormalizedReceiptData,
    NormalizedReceiptItem,
} from "@/features/printer/types/receipt.types";
import {
    computeItemWholesaleDiscount,
    extractCompoundedItems,
} from "@/features/printer/utils/receipt-normalizer";

export type ReceiptRawItem = NormalizedReceiptItem;
export type ReceiptData = NormalizedReceiptData;

const WIDTH = 32;
const TITLE_WIDTH = 32;

const money = (
    value: number | string,
): string =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
    })
        .format(Number(value || 0))
        // Intl currency bisa menghasilkan NBSP.
        // Printer thermal lebih aman menggunakan spasi biasa.
        .replace(/\u00A0/g, " ");

const formatDate = (
    value?: string | Date | null,
): string => {
    if (!value) return "-";

    return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(new Date(value));
};

const leftRight = (
    left: string,
    right: string,
    width = WIDTH,
): string => {
    const leftText = String(left)
        .replace(/\u00A0/g, " ");

    const rightText = String(right)
        .replace(/\u00A0/g, " ");

    const available =
        width -
        leftText.length -
        rightText.length;

    if (available < 1) {
        return (
            leftText.substring(
                0,
                Math.max(
                    0,
                    width -
                        rightText.length -
                        1,
                ),
            ) +
            " " +
            rightText
        ).substring(0, width);
    }

    return (
        leftText +
        " ".repeat(available) +
        rightText
    );
};

const wrapText = (
    text: string,
    width = WIDTH,
): string[] => {
    const words = String(text || "")
        .replace(/\u00A0/g, " ")
        .split(/\s+/);

    const lines: string[] = [];
    let current = "";

    for (const word of words) {
        if (!word) continue;

        if (!current) {
            current = word;
            continue;
        }

        if (
            current.length +
                1 +
                word.length <=
            width
        ) {
            current += ` ${word}`;
        } else {
            lines.push(current);
            current = word;
        }
    }

    if (current) {
        lines.push(current);
    }

    return lines;
};

const divider = (
    char = "-",
): string =>
    char.repeat(WIDTH);

export function buildReceiptMobileApp58(
    data: ReceiptData,
): string {
    const {
        sale,
        setting: app,
    } = data;

    const isDebt =
        sale.metode_pembayaran ===
        "debt";

    const isOffline =
        String(sale.uid).startsWith(
            "OFFLINE-",
        );

    const hasCardDp =
        isDebt &&
        (sale.card_amount ?? 0) > 0;

    const items =
        ((
            sale.items as ReceiptRawItem[]
        ) || []);

    const lines: string[] = [];

    // =========================
    // HEADER
    // =========================

    lines.push(
        ...wrapText(
            String(
                app.app_name ??
                    "MSDS POS",
            ).toUpperCase(),
            TITLE_WIDTH,
        ).map((line) => `[[TITLE]]${line}`),
    );

    if (app.app_address) {
        lines.push(
            ...wrapText(
                String(app.app_address),
                WIDTH,
            ).map((line) => `[[C]]${line}`),
        );
    }

    if (app.app_phone) {
        lines.push(
            `[[CB]]TELP: ${app.app_phone}`,
        );
    }

    lines.push(divider());

    // =========================
    // OFFLINE
    // =========================

    if (isOffline) {
        lines.push("[[CB]]*** OFFLINE DRAFT ***");
        lines.push("[[CB]]BELUM DISINKRONISASI");
        lines.push(divider());
    }

    // =========================
    // TRANSACTION
    // =========================

    lines.push(
        leftRight(
            `Kasir: ${
                sale.user?.name || sale.user?.nama || "-"
            }`,
            "POS-01",
            WIDTH,
        ),
    );

    lines.push(
        leftRight(
            String(
                sale.nomor_transaksi ??
                    sale.uid ??
                    "-",
            ),
            formatDate(
                sale.tanggal_transaksi || sale.created_at,
            ),
            WIDTH,
        ),
    );

    if (sale.member?.nama) {
        const memberDisplay = sale.member.kode
            ? `${sale.member.nama} (${sale.member.kode})`
            : String(sale.member.nama);
        lines.push(
            `[[B]]${leftRight(
                "Member:",
                memberDisplay,
                WIDTH,
            )}`,
        );
    }

    lines.push(divider());

    // =========================
    // ITEMS (COMPACT)
    // =========================

    for (const item of items) {
        const qty = Number(
            item.kuantitas || 0,
        );

        const price = Number(
            item.harga_satuan || 0,
        );

        const productName =
            String(
                item.nama_produk ??
                    "-",
            ).replace(
                /\u00A0/g,
                " ",
            );

        lines.push(
            ...wrapText(
                productName,
                WIDTH,
            ),
        );

        lines.push(
            leftRight(
                `  ${qty} x ${money(price)}`,
                money(qty * price),
                WIDTH,
            ),
        );

        const explicitDiscount = Number(
            item.diskon_item || 0,
        );
        const itemDiscount =
            explicitDiscount > 0
                ? explicitDiscount
                : computeItemWholesaleDiscount(
                      qty,
                      price,
                      item.harga_grosir,
                      item.min_qty_grosir,
                  );

        if (itemDiscount > 0) {
            lines.push(
                `[[B]]${leftRight(
                    "  *Potongan Grosir :",
                    `-${money(itemDiscount)}`,
                    WIDTH,
                )}`,
            );
        }
    }

    // =========================
    // COMPOUNDED ITEMS (RACIKAN)
    // =========================

    const compoundedList: NormalizedCompoundedItem[] =
        extractCompoundedItems(sale);

    if (compoundedList.length > 0) {
        for (const comp of compoundedList) {
            const kemasan = comp.jumlah_kemasan ?? 1;
            const namaRacikan = `[RACIKAN] ${comp.nama_racikan} (${kemasan} bungkus)`;
            lines.push(
                ...wrapText(namaRacikan, WIDTH).map(
                    (l) => `[[B]]${l}`,
                ),
            );

            if (comp.aturan_pakai) {
                lines.push(
                    ...wrapText(`  Signa: ${comp.aturan_pakai}`, WIDTH),
                );
            }

            const ingredients = Array.isArray(comp.ingredients) ? comp.ingredients : [];
            const ingNames = ingredients
                .map((i) => i.nama_produk || i.product?.nama)
                .filter(Boolean)
                .join(", ");

            if (ingNames) {
                lines.push(...wrapText(`  Bahan: ${ingNames}`, WIDTH));
            }

            const totalFees = Number(comp.tuslah_fee || 0) + Number(comp.embalase_fee || 0);
            if (totalFees > 0) {
                lines.push(leftRight("  Tuslah & Embalase", money(totalFees), WIDTH));
            }

            lines.push(
                `[[B]]${leftRight(
                    "  Total Racikan",
                    money(Number(comp.total_harga || 0)),
                    WIDTH,
                )}`,
            );
        }
    }

    lines.push(divider());

    // =========================
    // TOTAL
    // =========================

    lines.push(
        leftRight(
            "Subtotal:",
            money(
                sale.subtotal ?? 0,
            ),
            WIDTH,
        ),
    );

    if ((sale.diskon ?? 0) > 0) {
        lines.push(
            leftRight(
                "Diskon:",
                `- ${money(
                    sale.diskon ?? 0,
                )}`,
                WIDTH,
            ),
        );
    }

    if (
        (sale.diskon_grosir ?? 0) >
        0
    ) {
        lines.push(
            leftRight(
                "Diskon Grosir:",
                `- ${money(
                    sale.diskon_grosir ?? 0,
                )}`,
                WIDTH,
            ),
        );
    }

    if ((sale.pajak ?? 0) > 0) {
        lines.push(
            leftRight(
                "Pajak:",
                money(
                    sale.pajak ?? 0,
                ),
                WIDTH,
            ),
        );
    }

    lines.push(
        `[[TOTAL]]${leftRight(
            "TOTAL:",
            money(
                sale.total ?? 0,
            ),
            TITLE_WIDTH,
        )}`,
    );

    lines.push(divider());

    // =========================
    // PAYMENT
    // =========================

    if (isDebt) {
        lines.push(
            `[[B]]${leftRight(
                "DP Tunai:",
                money(
                    sale.cash_amount ??
                        sale.cash_received ??
                        0,
                ),
                WIDTH,
            )}`,
        );

        if (hasCardDp) {
            lines.push(
                `[[B]]${leftRight(
                    "DP Transfer:",
                    money(
                        sale.card_amount ?? 0,
                    ),
                    WIDTH,
                )}`,
            );

            lines.push(
                leftRight(
                    "  Kartu:",
                    String(
                        sale.jenis_kartu ??
                            "Debit",
                    ).toUpperCase(),
                    WIDTH,
                ),
            );

            lines.push(
                leftRight(
                    "  No Kartu:",
                    `**** ${
                        sale.nomor_kartu_akhir ??
                        "0000"
                    }`,
                    WIDTH,
                ),
            );
        }

        lines.push(
            `[[B]]${leftRight(
                "Hutang Baru:",
                money(
                    sale.debt_amount ??
                        0,
                ),
                WIDTH,
            )}`,
        );
    } else if (
        sale.metode_pembayaran ===
        "cash"
    ) {
        lines.push(
            `[[B]]${leftRight(
                "Tunai:",
                money(
                    sale.nominal_bayar ??
                        0,
                ),
                WIDTH,
            )}`,
        );

        lines.push(
            `[[B]]${leftRight(
                "Kembali:",
                money(
                    sale.kembalian ??
                        0,
                ),
                WIDTH,
            )}`,
        );
    } else {
        lines.push(
            `[[B]]${leftRight(
                `Kartu ${
                    sale.jenis_kartu ??
                    ""
                }:`,
                `**** ${
                    sale.nomor_kartu_akhir ??
                    ""
                }`,
                WIDTH,
            )}`,
        );
    }

    lines.push(divider());

    // =========================
    // FOOTER
    // =========================

    lines.push("[[C]]Terima Kasih Atas Kunjungan Anda");
    lines.push("[[C]]Barang yang sudah dibeli");
    lines.push("[[C]]tidak dapat ditukar/dikembalikan");

    return lines.join("\n");
}

function capitalizeWords(text: string): string {
    return text.replace(/\b\w/g, (char) => char.toUpperCase());
}

export function buildSaleReceiptFlutterPayload(
    data: ReceiptData,
): FlutterSaleReceiptPayload {
    const { sale, setting: app } = data;

    const isDebt = sale.metode_pembayaran === "debt";
    const isOffline = String(sale.uid).startsWith("OFFLINE-");
    const hasCardDp = isDebt && (sale.card_amount ?? 0) > 0;
    const rawItems = (sale.items as ReceiptRawItem[]) || [];

    const items: FlutterSaleReceiptItemPayload[] = rawItems.map((item) => {
        const qty = Number(item.kuantitas || 0);
        const normalPrice = Number(item.harga_satuan || 0);
        const explicitDiscount = Number(item.diskon_item || 0);
        const computedSavings = computeItemWholesaleDiscount(
            qty,
            normalPrice,
            item.harga_grosir,
            item.min_qty_grosir,
        );
        const totalSavings =
            explicitDiscount > 0 ? explicitDiscount : computedSavings;

        return {
            nama_produk: String(item.nama_produk ?? "-").replace(/\u00A0/g, " "),
            qty,
            harga_satuan_formatted: money(normalPrice),
            subtotal_formatted: money(qty * normalPrice),
            ...(totalSavings > 0
                ? { potongan_grosir_formatted: `-${money(totalSavings)}` }
                : {}),
        };
    });

    const compoundedList: NormalizedCompoundedItem[] =
        extractCompoundedItems(sale);

    const compoundedItems: FlutterSaleCompoundedPayload[] = compoundedList.map(
        (comp) => {
            const ingredients = Array.isArray(comp.ingredients)
                ? comp.ingredients
                : [];
            const ingredientNames = ingredients
                .map((i) => i.nama_produk || i.product?.nama)
                .filter(Boolean)
                .join(", ");
            const totalFees =
                Number(comp.tuslah_fee || 0) + Number(comp.embalase_fee || 0);

            return {
                title: `[RACIKAN] ${comp.nama_racikan} (${comp.jumlah_kemasan ?? 1} bungkus)`,
                ...(comp.aturan_pakai
                    ? { signa: `Signa: ${String(comp.aturan_pakai)}` }
                    : {}),
                ...(ingredientNames ? { bahan: `Bahan: ${ingredientNames}` } : {}),
                fees_formatted: money(totalFees),
                total_formatted: money(Number(comp.total_harga || 0)),
            };
        },
    );

    const paymentRows: FlutterPaymentRowPayload[] = [];
    if (isDebt) {
        paymentRows.push({
            label: "DP Tunai:",
            value: money(sale.cash_amount ?? sale.cash_received ?? 0),
            bold: true,
        });

        if (hasCardDp) {
            paymentRows.push({
                label: "DP Transfer:",
                value: money(sale.card_amount ?? 0),
                bold: true,
            });
            paymentRows.push({
                label: "Kartu:",
                value: String(sale.jenis_kartu ?? "Debit").toUpperCase(),
                sub_note: true,
            });
            paymentRows.push({
                label: "No Kartu:",
                value: `**** ${sale.nomor_kartu_akhir ?? "0000"}`,
                sub_note: true,
            });
        }

        paymentRows.push({
            label: "Hutang Baru:",
            value: money(sale.debt_amount ?? 0),
            bold: true,
        });
    } else if (sale.metode_pembayaran === "cash") {
        paymentRows.push({
            label: "Tunai:",
            value: money(sale.nominal_bayar ?? 0),
            bold: true,
        });
        paymentRows.push({
            label: "Kembali:",
            value: money(sale.kembalian ?? 0),
            bold: true,
        });
    } else {
        paymentRows.push({
            label: capitalizeWords(`Kartu ${sale.jenis_kartu ?? ""}:`),
            value: `**** ${sale.nomor_kartu_akhir ?? ""}`,
            bold: true,
        });
    }

    const memberDisplay = sale.member?.nama
        ? `${sale.member.nama} (${sale.member.kode ?? ""})`
        : undefined;

    return {
        type: "sale",
        store_name: String(app.app_name || "MSDS POS"),
        ...(app.app_address ? { store_address: String(app.app_address) } : {}),
        ...(app.app_phone ? { store_phone: String(app.app_phone) } : {}),
        is_offline: isOffline,
        cashier_name: String(sale.user?.name || sale.user?.nama || "-"),
        terminal: "POS-01",
        trx_number: String(sale.nomor_transaksi ?? sale.uid ?? "-"),
        date_formatted: formatDate(sale.tanggal_transaksi || sale.created_at).replace(
            /\u00A0/g,
            " ",
        ),
        ...(memberDisplay ? { member_display: memberDisplay } : {}),
        items,
        compounded_items: compoundedItems,
        subtotal_formatted: money(sale.subtotal ?? 0),
        ...((sale.diskon ?? 0) > 0
            ? { diskon_formatted: `- ${money(sale.diskon ?? 0)}` }
            : {}),
        ...((sale.diskon_grosir ?? 0) > 0
            ? { diskon_grosir_formatted: `- ${money(sale.diskon_grosir ?? 0)}` }
            : {}),
        ...((sale.pajak ?? 0) > 0
            ? { pajak_formatted: money(sale.pajak ?? 0) }
            : {}),
        total_formatted: money(sale.total ?? 0),
        payment_rows: paymentRows,
        footer_lines: [
            "Terima Kasih Atas Kunjungan Anda",
            "Barang yang sudah dibeli",
            "tidak dapat ditukar/dikembalikan",
        ],
    };
}
