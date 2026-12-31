"use client";

import { useEffect, useMemo } from "react";
import { useForm, FormProvider, Controller, type Resolver, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { IconPlus, IconEdit, IconLoader2 } from "@tabler/icons-react";

import { BaseDialog } from "@/components/ui/base-dialog";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/forms/form-input";
import { FormSelect } from "@/components/forms/form-select";
import { FormTextarea } from "@/components/forms/form-textarea";
import { Switch } from "@/components/ui/switch";
import { coaSchema, type CoaSchemaInput } from "../../schemas/coa-schema";
import { useCreateChartOfAccount, useUpdateChartOfAccount, useFlatChartOfAccounts } from "../../api/coa-api";
import {
    COA_TYPE_OPTIONS,
    getNormalBalanceByType
} from "../../constants/coa-constants";
import { FormCoaPicker } from "../shared";
import type { ChartOfAccount } from "../../types";

interface CoaDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    account: ChartOfAccount | null; // null means create mode
    parentAccount?: ChartOfAccount | null; // preselected parent when creating a sub-account
}

export function CoaDialog({
    open,
    onOpenChange,
    account,
    parentAccount,
}: CoaDialogProps) {
    const isEdit = !!account;
    const createMutation = useCreateChartOfAccount();
    const updateMutation = useUpdateChartOfAccount();
    const { data: flatAccounts } = useFlatChartOfAccounts();

    // Exclude current account and all of its descendants to prevent circular parent loops
    const excludedParentUids = useMemo(() => {
        if (!account?.uid) return [];
        const excluded = new Set<string>([account.uid]);
        if (flatAccounts && flatAccounts.length > 0) {
            let added = true;
            while (added) {
                added = false;
                for (const acc of flatAccounts) {
                    if (acc.parent_uid && excluded.has(acc.parent_uid) && !excluded.has(acc.uid)) {
                        excluded.add(acc.uid);
                        added = true;
                    }
                }
            }
        }
        return Array.from(excluded);
    }, [account, flatAccounts]);

    const methods = useForm<CoaSchemaInput>({
        resolver: zodResolver(coaSchema) as Resolver<CoaSchemaInput>,
        defaultValues: {
            kode: "",
            nama: "",
            tipe: "asset",
            saldo_normal: "debit",
            parent_uid: "",
            is_active: true,
            keterangan: "",
        },
    });

    const {
        handleSubmit,
        reset,
        setValue,
        control,
        formState: { isSubmitting },
    } = methods;

    const watchedParentUid = useWatch({
        control,
        name: 'parent_uid'
    });
    const watchedTipe = useWatch({
        control,
        name: 'tipe'
    });

    // Reset/populate form values when dialog opens or changes
    useEffect(() => {
        if (open) {
            if (isEdit && account) {
                reset({
                    kode: account.kode,
                    nama: account.nama,
                    tipe: account.tipe,
                    saldo_normal: getNormalBalanceByType(account.tipe),
                    parent_uid: account.parent_uid || "",
                    is_active: account.is_active,
                    keterangan: account.keterangan || "",
                });
            } else {
                const initialType = parentAccount ? parentAccount.tipe : "asset";
                reset({
                    kode: "",
                    nama: "",
                    tipe: initialType,
                    saldo_normal: getNormalBalanceByType(initialType),
                    parent_uid: parentAccount ? parentAccount.uid : "",
                    is_active: true,
                    keterangan: "",
                });
            }
        }
    }, [open, isEdit, account, parentAccount, reset]);

    // Auto-set Tipe when Parent is selected (must match parent type)
    useEffect(() => {
        if (watchedParentUid && flatAccounts) {
            const parent = flatAccounts.find((a) => a.uid === watchedParentUid);
            if (parent) {
                setValue("tipe", parent.tipe);
                setValue("saldo_normal", getNormalBalanceByType(parent.tipe));
            }
        }
    }, [watchedParentUid, flatAccounts, setValue]);

    // Auto-set default Debit / Kredit when Tipe changes
    useEffect(() => {
        if (watchedTipe) {
            setValue("saldo_normal", getNormalBalanceByType(watchedTipe));
        }
    }, [watchedTipe, setValue]);

    const onSubmit = async (data: CoaSchemaInput) => {
        try {
            const payload: CoaSchemaInput = {
                ...data,
                saldo_normal: getNormalBalanceByType(data.tipe),
            };

            if (isEdit && account) {
                await updateMutation.mutateAsync({
                    uid: account.uid,
                    data: payload,
                });
                toast.success(`Akun ${payload.kode} - ${payload.nama} berhasil diperbarui.`);
            } else {
                await createMutation.mutateAsync(payload);
                toast.success(`Akun ${payload.kode} - ${payload.nama} berhasil dibuat.`);
            }
            onOpenChange(false);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Gagal menyimpan akun.";
            toast.error(msg);
        }
    };


    const dialogTitle = (
        <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg border bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-950/30 dark:text-indigo-400 dark:border-indigo-900/50">
                {isEdit ? <IconEdit size={18} /> : <IconPlus size={18} />}
            </div>
            <span>{isEdit ? "Ubah Akun" : "Tambah Akun Baru"}</span>
        </div>
    );

    return (
        <BaseDialog
            open={open}
            onOpenChange={onOpenChange}
            title={dialogTitle}
            className="sm:max-w-lg"
        >
            <FormProvider {...methods}>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
                    {/* Parent selection */}
                    <div id="form-coa-parent">
                        <FormCoaPicker
                            name="parent_uid"
                            label="Akun Induk (Parent Account)"
                            placeholder="Pilih Akun Induk (Kosongkan jika akun utama/level 1)"
                            dialogTitle="Pilih Akun Induk (Parent CoA)"
                            accounts={flatAccounts}
                            isPostable={null}
                            excludeUids={excludedParentUids}
                            allowClear={true}
                            size="md"
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {/* Kode Akun */}
                        <FormInput<CoaSchemaInput>
                            name="kode"
                            label="Kode Akun *"
                            placeholder="Contoh: 1-1000, 1101, dll."
                            disabled={isSubmitting}
                        />

                        {/* Nama Akun */}
                        <FormInput<CoaSchemaInput>
                            name="nama"
                            id={isEdit ? "edit_nama" : "nama"}
                            label="Nama Akun *"
                            placeholder="Contoh: Kas Kecil, Piutang Dagang"
                            disabled={isSubmitting}
                        />
                    </div>

                    {/* Tipe Akun */}
                    <div id="form-coa-tipe">
                        <FormSelect<CoaSchemaInput>
                            name="tipe"
                            label="Tipe Akun *"
                            placeholder="Pilih Tipe Akun"
                            options={COA_TYPE_OPTIONS}
                            disabled={isSubmitting || !!watchedParentUid}
                        />
                    </div>

                    {/* Status Aktif */}
                    <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                        <div className="space-y-0.5">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                Akun Aktif
                            </span>
                            <p className="text-[10px] text-slate-500">
                                Nonaktifkan jika akun ini tidak digunakan lagi dalam transaksi.
                            </p>
                        </div>
                        <Controller
                            name="is_active"
                            control={control}
                            render={({ field }) => (
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    disabled={isSubmitting}
                                />
                            )}
                        />
                    </div>

                    {/* Keterangan */}
                    <FormTextarea<CoaSchemaInput>
                        name="keterangan"
                        label="Keterangan / Deskripsi"
                        placeholder="Masukkan deskripsi mengenai penggunaan akun ini (opsional)..."
                        className="min-h-10"
                        disabled={isSubmitting}
                    />

                    {/* Submit & Cancel Buttons */}
                    <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="h-10 text-xs font-bold rounded-xl"
                            disabled={isSubmitting}
                        >
                            Batal
                        </Button>
                        <Button
                            id="btn-submit-coa"
                            type="submit"
                            className="h-10 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 rounded-xl flex items-center gap-1.5"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <>
                                    <IconLoader2 size={14} className="animate-spin" />
                                    <span>Menyimpan...</span>
                                </>
                            ) : (
                                <span>{isEdit ? "Simpan Perubahan" : "Simpan Akun"}</span>
                            )}
                        </Button>
                    </div>
                </form>
            </FormProvider>
        </BaseDialog>
    );
}
