"use client";

import * as React from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppButton } from "@/components/shared/app-button";
import {
    IconEye,
    IconEyeOff,
    IconLock,
    IconUser,
} from "@tabler/icons-react";
import { loginSchema, type LoginInput } from "../schemas/login-schema";
import { AUTH_APP_SUBTITLE } from "../constants/auth-constants";
import { MsdsLogo } from "./mitrasova-logo";

interface LoginCardProps {
    onSubmit: (data: LoginInput) => Promise<void>;
    isLoading: boolean;
}

export function LoginCard({
    onSubmit,
    isLoading,
}: LoginCardProps) {
    const [showPassword, setShowPassword] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginInput>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            username: "",
            password: "",
        },
    });

    return (
        <Card className="shadow-[0_20px_50px_rgba(15,23,42,0.06)] hover:shadow-[0_20px_50px_rgba(16,185,129,0.06)] border border-slate-100 hover:border-emerald-500/20 transition-all duration-500 rounded-2xl bg-white/95 backdrop-blur-sm overflow-hidden">
            <CardContent className="p-6 md:p-7 space-y-5">
                {/* Unified Branding Header */}
                <div className="flex flex-col items-center text-center space-y-3 pt-1">
                    <div className="inline-flex items-center justify-center gap-3.5">
                        <MsdsLogo
                            variant="wordmark"
                            className="h-11 sm:h-12 w-auto object-contain shrink-0"
                        />
                        <span
                            className="h-9 sm:h-10 w-[1.5px] rounded-full bg-gradient-to-b from-slate-200 via-slate-300 to-slate-200 shrink-0"
                            aria-hidden="true"
                        />
                        <div className="flex flex-col items-start justify-center text-left leading-none">
                            <span className="text-[22px] sm:text-[25px] font-black tracking-[0.06em] bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent leading-none">
                                POS
                            </span>
                            <span className="text-[8px] sm:text-[8.5px] font-extrabold tracking-[0.18em] text-emerald-600 uppercase mt-1 leading-none">
                                POINT OF SALE
                            </span>
                        </div>
                    </div>

                    <div className="w-full flex items-center gap-3 pt-1">
                        <div className="h-px flex-1 bg-slate-100" />
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-[0.16em] shrink-0">
                            {AUTH_APP_SUBTITLE}
                        </p>
                        <div className="h-px flex-1 bg-slate-100" />
                    </div>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            Username
                        </label>
                        <div className="relative group">
                            <IconUser
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors duration-300"
                                size={18}
                            />
                            <Input
                                type="text"
                                placeholder="Masukkan username Anda"
                                className="pl-10 h-10 bg-slate-50/50 hover:bg-slate-50/80 focus:bg-white text-slate-800 text-[13px] border-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500 transition-all duration-300 rounded-xl"
                                disabled={isLoading}
                                {...register("username")}
                            />
                        </div>
                        {errors.username && (
                            <p className="text-[10px] text-rose-500 font-medium">
                                {errors.username.message}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            Password
                        </label>
                        <div className="relative group">
                            <IconLock
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors duration-300"
                                size={18}
                            />
                            <Input
                                type={showPassword ? "text" : "password"}
                                placeholder="Masukkan password Anda"
                                className="pl-10 pr-10 h-10 bg-slate-50/50 hover:bg-slate-50/80 focus:bg-white text-slate-800 text-[13px] border-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-500/10 focus-visible:border-emerald-500 transition-all duration-300 rounded-xl"
                                disabled={isLoading}
                                {...register("password")}
                            />
                            <AppButton
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors duration-200"
                                disabled={isLoading}
                            >
                                {showPassword ? (
                                    <IconEyeOff size={18} />
                                ) : (
                                    <IconEye size={18} />
                                )}
                            </AppButton>
                        </div>
                        {errors.password && (
                            <p className="text-[10px] text-rose-500 font-medium">
                                {errors.password.message}
                            </p>
                        )}
                    </div>

                    <AppButton
                        type="submit"
                        className="w-full h-10 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-[13px] rounded-xl flex items-center justify-center gap-2 mt-4 cursor-pointer shadow-lg shadow-emerald-600/15 hover:shadow-emerald-600/25 active:scale-[0.98] transition-all duration-300"
                        isLoading={isLoading}
                        loadingText="Mohon tunggu..."
                    >
                        Masuk
                    </AppButton>
                </form>
            </CardContent>
        </Card>
    );
}
