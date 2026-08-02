"use client";

import { resetPasswordAction } from "@/actions/auth-actions";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Invalid Token State
  if (!token) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-site-red/10 text-site-red">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-charcoal-700">
          Invalid Reset Link
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-charcoal-700/70">
          This password reset link is missing a valid security token. Please
          request a new link.
        </p>
        <div className="mt-6">
          <Button asChild className="w-full">
            <Link href="/login/forgot-password">Request new reset link</Link>
          </Button>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const formData = new FormData();
    formData.append("token", token);
    formData.append("password", password);

    startTransition(async () => {
      const res = await resetPasswordAction(formData);

      if (res?.error) {
        setError(res.error);
      } else if (res?.success) {
        setIsSuccess(true);
      }
    });
  };

  // Success State
  if (isSuccess) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-charcoal-700">
          Password Updated!
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-charcoal-700/70">
          Your password has been successfully reset. You can now sign in with
          your new password.
        </p>
        <div className="mt-6">
          <Button onClick={() => router.push("/login")} className="w-full">
            Proceed to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-charcoal-700">
          Set New Password
        </h2>
        <p className="mt-1 text-xs text-charcoal-700/60">
          Please enter a strong password with at least 8 characters.
        </p>
      </div>

      {/* New Password Input */}
      <div>
        <label
          htmlFor="password"
          className="mb-1 block text-sm font-medium text-charcoal-700"
        >
          New Password
        </label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            placeholder="••••••••"
            disabled={isPending}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-700/50 hover:text-charcoal-700 focus:outline-none"
            tabIndex={-1}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Confirm Password Input */}
      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-1 block text-sm font-medium text-charcoal-700"
        >
          Confirm Password
        </label>
        <Input
          id="confirmPassword"
          type={showPassword ? "text" : "password"}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          placeholder="••••••••"
          disabled={isPending}
        />
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-site-red/20 bg-site-red/10 p-3 text-sm text-site-red"
        >
          {error}
        </div>
      )}

      {/* Submit Button */}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Updating password…" : "Reset password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-sm">
        {/* Header & Branding */}
        <div className="mb-8 text-center">
          <Logo className="mx-auto h-24 w-auto" />
          <h1 className="font-display text-4xl font-bold tracking-wide text-charcoal-700">
            CQMS
          </h1>
          <p className="mt-1 text-sm text-charcoal-700/60">
            Construction Quality Management System
          </p>
        </div>

        {/* Card Container */}
        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-lg">
          <Suspense
            fallback={
              <div className="py-8 text-center text-xs text-charcoal-700/60">
                Loading password reset...
              </div>
            }
          >
            <ResetPasswordForm />
          </Suspense>
        </div>

        {/* Footer Link back to Login */}
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="text-charcoal-700/70 hover:underline">
            ← Back to sign in
          </Link>
        </div>

        {/* System Info Footer */}
        <p className="mt-6 text-center text-xs text-charcoal-700/50">
          Internal System · Access Provisioned by Dept. of QA
        </p>
      </div>
    </main>
  );
}
