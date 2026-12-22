"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, MailCheck } from "lucide-react";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [devResetPath, setDevResetPath] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (values: ForgotValues) => {
    setError(null);
    setSent(false);
    setDevResetPath(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Failed to send reset link");
        return;
      }
      setEmailConfigured(Boolean(data?.emailConfigured));
      setDevResetPath(typeof data?.devResetPath === "string" ? data.devResetPath : null);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset link");
    }
  };

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <MailCheck className="h-5 w-5 text-blue-600" />
          Forgot password
        </CardTitle>
        <CardDescription>
          Enter your registered email and we will send a secure password reset link.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        {sent && (
          <Alert variant={emailConfigured || devResetPath ? "success" : "info"}>
            {emailConfigured ? (
              "If an account exists for that email, a password reset link has been sent."
            ) : devResetPath ? (
              <div className="space-y-2">
                <p>
                  Reset token generated (local dev mode — SMTP is not configured in{" "}
                  <code className="font-mono">.env.local</code>).
                </p>
                <Link
                  href={devResetPath}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Continue to Reset Password <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              "If an account exists for that email and SMTP is configured, a password reset link has been sent."
            )}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Send Reset Link
          </Button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          <Link href="/login" className="font-semibold text-blue-600 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
