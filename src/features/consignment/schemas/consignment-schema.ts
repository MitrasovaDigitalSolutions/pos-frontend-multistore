import { z } from "zod";

export const consignmentItemSchema = z.object({
  product_uid: z.string().min(1, "Produk wajib dipilih."),
  kuantitas: z.coerce.number().min(0.01, "Jumlah minimal 0.01"),
  harga_beli: z.coerce.number().min(0, "Harga beli tidak boleh negatif"),
  update_harga_jual: z.boolean(),
  harga_jual_baru: z.number().nullable().optional(),
  margin_baru: z.number().nullable().optional(),
});

export const consignmentReceivingSchema = z
  .object({
    supplier_uid: z
      .string()
      .nullable()
      .optional()
      .refine((val) => Boolean(val && val.trim().length > 0), {
        message: "Supplier / Pemasok wajib dipilih",
      }),
    supplier: z.string().nullable().optional(),
    tanggal_terima: z
      .string()
      .nullable()
      .optional()
      .refine((val) => Boolean(val && val.trim().length > 0), {
        message: "Tanggal terima wajib diisi",
      }),
    tanggal_jatuh_tempo: z
      .string()
      .nullable()
      .optional()
      .refine((val) => Boolean(val && val.trim().length > 0), {
        message: "Tanggal jatuh tempo wajib diisi",
      }),
    catatan: z.string().nullable().optional(),
    items: z.array(consignmentItemSchema).min(1, "Minimal 1 item konsinyasi wajib diisi"),
  })
  .refine(
    (data) => {
      if (!data.tanggal_terima || !data.tanggal_jatuh_tempo) return true;
      return data.tanggal_jatuh_tempo >= data.tanggal_terima;
    },
    {
      message: "Tanggal jatuh tempo tidak boleh sebelum tanggal terima",
      path: ["tanggal_jatuh_tempo"],
    },
  );

export const consignmentPaymentSchema = z.object({
  jumlah_bayar: z.coerce.number().min(0, "Jumlah bayar tidak boleh negatif"),
  cash_account_uid: z.string().min(1, "Akun kas wajib dipilih"),
  tanggal_bayar: z.string().optional(),
  catatan: z.string().nullable().optional(),
});

export type ConsignmentReceivingFormValues = z.infer<typeof consignmentReceivingSchema>;
export type ConsignmentPaymentFormValues = z.infer<typeof consignmentPaymentSchema>;
