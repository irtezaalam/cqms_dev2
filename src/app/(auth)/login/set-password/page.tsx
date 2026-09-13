"use client";

import { setInitialPasswordAction } from "@/actions/auth-actions";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validatePassword } from "@/lib/validations/password";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";

function SetPasswordForm() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!token) {
      setError("This setup link is missing a token.");
      return;
    }

    const formData = new FormData();
    formData.set("token", token);
    formData.set("password", password);
    formData.set("confirmPassword", confirmPassword);
    startTransition(async () => {
      const result = await setInitialPasswordAction(formData);
      if (result.error) setError(result.error);
      if (result.success) setSuccess(true);
    });
  }

  if (success) {
    return (
      <div className="text-center">
        <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
        <h2 className="text-lg font-semibold text-charcoal-700">
          Password set successfully
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-charcoal-700/70">
          Your account is ready. You can now sign in with your new password.
        </p>
        <Button onClick={() => router.push("/login")} className="mt-6 w-full">
          Proceed to Login
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-charcoal-700">
          Set your password
        </h2>
        <p className="mt-1 text-xs text-charcoal-700/60">
          Choose a password with at least 8 characters.
        </p>
      </div>
      <PasswordField
        id="password"
        label="New Password"
        value={password}
        onChange={setPassword}
        show={showPassword}
        onToggle={() => setShowPassword((visible) => !visible)}
        disabled={isPending}
      />
      <PasswordField
        id="confirmPassword"
        label="Confirm Password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        show={showPassword}
        onToggle={() => setShowPassword((visible) => !visible)}
        disabled={isPending}
      />
      {error && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-site-red/20 bg-site-red/10 p-3 text-sm text-site-red"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Setting password..." : "Set password"}
      </Button>
    </form>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-sm font-medium text-charcoal-700"
      >
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="••••••••"
          minLength={8}
          required
          disabled={disabled}
          className="pr-10"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-700/50 hover:text-charcoal-700 focus:outline-none"
          tabIndex={-1}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo className="mx-auto h-24 w-auto" />
          <h1 className="font-display text-4xl font-bold tracking-wide text-charcoal-700">
            CQMS
          </h1>
          <p className="mt-1 text-sm text-charcoal-700/60">
            Construction Quality Management System
          </p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-lg">
          <Suspense
            fallback={
              <div className="py-8 text-center text-xs text-charcoal-700/60">
                Loading setup...
              </div>
            }
          >
            <SetPasswordForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-charcoal-700/50">
          Already have an account?{" "}
          <Link href="/login" className="hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
