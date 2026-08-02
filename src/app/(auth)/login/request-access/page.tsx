"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/layout/logo";
import { requestAccountAction } from "@/actions/auth-actions";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

export default function RequestAccessPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const result = await requestAccountAction(formData);

    setIsSubmitting(false);

    if (result?.error) {
      setError(result.error);
    } else {
      setSubmitted(true);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-sm">

        {/* Header & Branding */}
        <div className="mb-8 text-center">
          <Logo className="mx-auto h-20 w-auto" />
          <h1 className="font-display text-3xl font-bold tracking-wide text-charcoal-700">
            Request Access
          </h1>
          <p className="mt-1 text-sm text-charcoal-700/60">
            CQMS Account Provisioning
          </p>
        </div>

        {/* Card Body */}
        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-lg">
          {submitted ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
              <h2 className="text-lg font-bold text-charcoal-700">
                Request Sent
              </h2>
              <p className="text-sm text-charcoal-700/70">
                Your account request has been emailed to the system administrator. You will receive access details once approved.
              </p>
              <Button asChild className="w-full mt-4">
                <Link href="/login">Return to Sign In</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Full Name */}
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-1 block text-sm font-medium text-charcoal-700"
                >
                  Full Name
                </label>
                <Input
                  id="fullName"
                  name="name"
                  type="text"
                  placeholder="e.g. John Doe"
                  required
                  disabled={isSubmitting}
                />
              </div>

              {/* Work Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-1 block text-sm font-medium text-charcoal-700"
                >
                  Work Email
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="name@company.com"
                  required
                  disabled={isSubmitting}
                />
              </div>

              {/* Department / Role */}
              <div>
                <label
                  htmlFor="department"
                  className="mb-1 block text-sm font-medium text-charcoal-700"
                >
                  Department / Role <span className="text-charcoal-700/40">(Optional)</span>
                </label>
                <Input
                  id="department"
                  name="department"
                  type="text"
                  placeholder="e.g. QA/QC Engineer"
                  disabled={isSubmitting}
                />
              </div>

              {/* Note */}
              <div>
                <label
                  htmlFor="note"
                  className="mb-1 block text-sm font-medium text-charcoal-700"
                >
                  Additional Information <span className="text-charcoal-700/40">(Optional)</span>
                </label>
                <Input
                  id="note"
                  name="note"
                  type="text"
                  placeholder="e.g. Project assigned: Edison Valeria"
                  disabled={isSubmitting}
                />
              </div>

              {/* Error Message */}
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-site-red/20 bg-site-red/10 p-3 text-sm text-site-red"
                >
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Submitting Request…" : "Submit Access Request"}
              </Button>

              {/* Back to Login */}
              <div className="pt-2 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-charcoal-700/70 hover:text-charcoal-700 hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>

      </div>
    </main>
  );
}
