"use client";

import { changePasswordAction } from "@/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useState, useTransition } from "react";

export function ChangePasswordForm() {
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await changePasswordAction(formData);
      if (result.error) {
        setError(result.error);
        return;
      }

      form.reset();
      setSuccess(true);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-lg space-y-5">
      <div>
        <label
          htmlFor="currentPassword"
          className="mb-1 block text-sm font-medium text-charcoal-700 dark:text-concrete-100"
        >
          Current password
        </label>
        <div className="relative">
          <Input
            id="currentPassword"
            name="currentPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            required
            disabled={isPending}
            className="pr-10"
          />
          <PasswordVisibilityButton
            visible={showPasswords}
            onClick={() => setShowPasswords((visible) => !visible)}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="newPassword"
          className="mb-1 block text-sm font-medium text-charcoal-700 dark:text-concrete-100"
        >
          New password
        </label>
        <div className="relative">
          <Input
            id="newPassword"
            name="newPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            placeholder="••••••••"
            minLength={8}
            required
            disabled={isPending}
            className="pr-10"
          />
          <PasswordVisibilityButton
            visible={showPasswords}
            onClick={() => setShowPasswords((visible) => !visible)}
          />
        </div>
        <p className="mt-1 text-xs text-charcoal-700/60 dark:text-concrete-200/60">
          Use at least 8 characters.
        </p>
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-1 block text-sm font-medium text-charcoal-700 dark:text-concrete-100"
        >
          Confirm new password
        </label>
        <div className="relative">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            placeholder="••••••••"
            minLength={8}
            required
            disabled={isPending}
            className="pr-10"
          />
          <PasswordVisibilityButton
            visible={showPasswords}
            onClick={() => setShowPasswords((visible) => !visible)}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-site-red/20 bg-site-red/10 p-3 text-sm text-site-red"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-site-green/20 bg-site-green/10 p-3 text-sm text-site-green"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Password updated successfully.</span>
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending ? "Updating password..." : "Update password"}
      </Button>
    </form>
  );
}

function PasswordVisibilityButton({
  visible,
  onClick,
}: {
  visible: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-700/50 hover:text-charcoal-700 focus:outline-none dark:text-concrete-200/50 dark:hover:text-concrete-100"
      tabIndex={-1}
      aria-label={visible ? "Hide password" : "Show password"}
    >
      {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  );
}
