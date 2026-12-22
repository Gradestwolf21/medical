"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, ShieldCheck, UserPlus } from "lucide-react";
import { registerSchema } from "@/lib/validations/schemas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { DPDP_PRIVACY_SUMMARY } from "@/lib/security/safety";

type RegisterFormValues = z.input<typeof registerSchema>;

export default function RegisterPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "individual",
      timezone: "Asia/Kolkata",
      dpdpConsent: false,
    },
  });

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) setValue("timezone", detected);
    } catch {
      // keep default
    }
  }, [setValue]);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setServerError(data?.error || "Registration failed");
        return;
      }

      setRedirecting(true);
      window.location.assign("/dashboard");
    } catch (err) {
      setRedirecting(false);
      setServerError(err instanceof Error ? err.message : "Registration failed");
    }
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <UserPlus className="h-5 w-5 text-blue-600" />
          Create your MediCare account
        </CardTitle>
        <CardDescription>
          Register as an individual, trusted family member, or caregiver.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              autoComplete="name"
              placeholder="Aarav Sharma"
              {...register("fullName")}
              aria-invalid={Boolean(errors.fullName)}
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...register("email")}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="role">Account Role</Label>
            <Select id="role" {...register("role")}>
              <option value="individual">Individual User (Managing my medicines)</option>
              <option value="family_member">Family Member (Supporting a loved one)</option>
              <option value="caregiver">Caregiver (Supporting patients/dependents)</option>
            </Select>
            {errors.role && (
              <p className="mt-1 text-xs text-rose-600">{errors.role.message}</p>
            )}
          </div>

          <input type="hidden" {...register("timezone")} />

          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Min 8 chars, A-Z & 0-9"
                    className="pr-10"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2.5 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Password must be at least 8 characters and include an uppercase letter (A-Z) and a number (0-9).
            </p>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                {...register("dpdpConsent")}
              />
              <span>
                <span className="font-semibold inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                  Consent & DPDP Privacy Notice:
                </span>{" "}
                I consent to MediCare processing my medication schedules and reminder logs.{" "}
                {DPDP_PRIVACY_SUMMARY}
              </span>
            </label>
            {errors.dpdpConsent && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.dpdpConsent.message}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" loading={isSubmitting || redirecting}>
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:underline">
            Sign In
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
