import type {
    CashDepositReceiptData,
    FlutterDepositReceiptPayload,
} from "@/features/printer/types/receipt.types";

export type { CashDepositReceiptData };

const MOBILE_WIDTH = 32;
const TITLE_WIDTH = 32;

function rupiah(value: number) {
    return new Intl.NumberFormat("id-ID").format(value);
}

function formatDate(value: string) {
    return new Date(value).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function leftRightText(left: string, right: string, width = MOBILE_WIDTH): string {
    const l = String(left || "").replace(/\u00A0/g, " ");
    const r = String(right || "").replace(/\u00A0/g, " ");
    const space = width - l.length - r.length;
    if (space < 1) {
        return (l.substring(0, Math.max(0, width - r.length - 1)) + " " + r).substring(0, width);
    }
    return l + " ".repeat(space) + r;
}

function wrapTextLines(text: string, width = MOBILE_WIDTH): string[] {
    const words = String(text || "").replace(/\u00A0/g, " ").split(/\s+/);
    const lines: string[] = [];
    let current = "";

    for (const word of words) {
        if (!word) continue;
        if (!current) {
            current = word;
        } else if (current.length + 1 + word.length <= width) {
            current += ` ${word}`;
        } else {
            lines.push(current);
            current = word;
        }
    }
    if (current) lines.push(current);
    return lines;
}

export function buildCashDepositMobileApp58(
    data: CashDepositReceiptData
): string {
    const total =
        data.session.opening_balance +
        data.session.cash_sales_total;
    const divider = "-".repeat(MOBILE_WIDTH);
    const lines: string[] = [];

    lines.push(
        ...wrapTextLines(
            (data.app_setting.app_name || "MSDS POS").toUpperCase(),
            TITLE_WIDTH
        ).map((l) => `[[TITLE]]${l}`)
    );
    if (data.app_setting.app_address) {
        lines.push(
            ...wrapTextLines(data.app_setting.app_address, MOBILE_WIDTH).map(
                (l) => `[[C]]${l}`
            )
        );
    }
    lines.push("[[CB]]STRUK SETORAN KASIR");
    lines.push(divider);
    lines.push(leftRightText("Waktu", formatDate(data.waktu).replace(/\u00A0/g, " ")));
    lines.push(leftRightText("Kasir", data.session.user.name || "Kasir"));
    lines.push(divider);
    lines.push("[[CB]]SALDO AWAL");
    lines.push(`[[TITLE]]Rp ${rupiah(data.session.opening_balance)}`);
    lines.push(divider);
    lines.push("[[CB]]PENDAPATAN");
    lines.push(`[[TITLE]]Rp ${rupiah(data.session.cash_sales_total)}`);
    lines.push(divider);
    lines.push("[[CB]]TOTAL SETORAN");
    lines.push(`[[TITLE]]Rp ${rupiah(total)}`);
    lines.push(divider);
    lines.push("[[C]]Selamat Istirahat");

    return lines.join("\n");
}

export function buildCashDepositFlutterPayload(
    data: CashDepositReceiptData
): FlutterDepositReceiptPayload {
    const total =
        data.session.opening_balance +
        data.session.cash_sales_total;

    return {
        type: "deposit",
        store_name: data.app_setting.app_name || "MSDS POS",
        ...(data.app_setting.app_address
            ? { store_address: data.app_setting.app_address }
            : {}),
        title: "STRUK SETORAN KASIR",
        waktu_formatted: formatDate(data.waktu).replace(/\u00A0/g, " "),
        cashier_name: data.session.user.name || "Kasir",
        sections: [
            {
                label: "SALDO AWAL",
                amount_formatted: `Rp ${rupiah(data.session.opening_balance)}`,
            },
            {
                label: "PENDAPATAN",
                amount_formatted: `Rp ${rupiah(data.session.cash_sales_total)}`,
            },
            {
                label: "TOTAL SETORAN",
                amount_formatted: `Rp ${rupiah(total)}`,
            },
        ],
        footer: "Selamat Istirahat",
    };
}

export function buildCashDepositText(
    data: CashDepositReceiptData
): string {

    const total =
        data.session.opening_balance +
        data.session.cash_sales_total

    return `
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>Struk Setoran Kasir</title>

<style>
*{
    box-sizing:border-box;
    margin:0;
    padding:0;
}

@page{
    size:48mm auto;
}

body{
    width:48mm;
    font-family:tahoma;
    font-size:11px;
    line-height:1.35;
    color:#000;
}

.receipt{
    width:100%;
}

.center{
    text-align:center;
}

.row{
    display:flex;
    justify-content:space-between;
    gap:8px;
    margin-left:5px;
    margin-right:5px;
}

.section{
    margin:10px 0;
}

hr{
    border:none;
    border-top:1px dashed #000;
    margin:8px 0;
}

.amount{
    text-align:center;
    font-size:16px;
    font-weight:bold;
    margin-top:4px;
}

.title{
    font-weight:bold;
    font-size:13px;
    text-align:center;
    margin-bottom:8px;
}

.store{
    text-align:center;
    margin-bottom:8px;
    margin-top:10px;
}

.footer{
    text-align:center;
    margin-top:10px;
}
</style>

</head>

<body>

<div class="receipt">

    <div class="store">
        <div><strong>${data.app_setting.app_name}</strong></div>
        ${
            data.app_setting.app_address
                ? `<div>${data.app_setting.app_address}</div>`
                : ""
        }
    </div>

    <div class="title">
        STRUK SETORAN KASIR
    </div>

    <hr>

    <div class="row">
        <span>Waktu</span>
        <span>${formatDate(data.waktu)}</span>
    </div>

    <div class="row">
        <span>Kasir</span>
        <span>${data.session.user.name}</span>
    </div>

    <hr>

    <div class="section">
        <div class="center"><strong>SALDO AWAL</strong></div>
        <div class="amount">
            Rp ${rupiah(data.session.opening_balance)}
        </div>
    </div>

    <hr>

    <div class="section">
        <div class="center"><strong>PENDAPATAN</strong></div>
        <div class="amount">
            Rp ${rupiah(data.session.cash_sales_total)}
        </div>
    </div>

    <hr>

    <div class="section">
        <div class="center"><strong>TOTAL SETORAN</strong></div>
        <div class="amount">
            Rp ${rupiah(total)}
        </div>
    </div>

    <hr>

    <div class="footer">
        Selamat Istirahat
    </div>

</div>

</body>
</html>
`
}