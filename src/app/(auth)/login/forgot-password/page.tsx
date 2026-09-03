"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { forgotPasswordAction } from "@/actions/auth-actions";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const formData = new FormData();
    formData.append("email", email);

    startTransition(async () => {
      const res = await forgotPasswordAction(formData);

      if (res?.error) {
        setError(res.error);
      } else if (res?.success) {
        setIsSubmitted(true);
      }
    });
  };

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
          {isSubmitted ? (
            /* Success State */
            <div className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-charcoal-700">
                Check your inbox
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-charcoal-700/70">
                If an active account exists for{" "}
                <span className="font-medium text-charcoal-700">{email}</span>,
                you will receive a password reset link shortly.
              </p>

              <div className="mt-6 space-y-3">
                <Button asChild className="w-full">
                  <Link href="/login">Back to Login</Link>
                </Button>
                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="text-xs text-charcoal-700/60 hover:underline"
                >
                  Didn&apos;t receive an email? Try again
                </button>
              </div>
            </div>
          ) : (
            /* Request Form State */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="text-base font-semibold text-charcoal-700">
                  Reset Password
                </h2>
                <p className="mt-1 text-xs text-charcoal-700/60">
                  Enter your work email and we&apos;ll send you a password reset link.
                </p>
              </div>

              {/* Email Input */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-1 block text-sm font-medium text-charcoal-700"
                >
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="name@edison-bd.com"
                  required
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
                {isPending ? "Sending link…" : "Send reset link"}
              </Button>
            </form>
          )}
        </div>

        {/* Footer Link back to Login */}
        <div className="mt-4 text-center text-xs">
          <Link
            href="/login"
            className="text-charcoal-700/70 hover:underline"
          >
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
