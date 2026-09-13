import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Header } from "@/components/layout/header";
import { KeyRound } from "lucide-react";

export default function SettingsPage() {
  return (
    <>
      <Header title="Settings" />
      <section className="space-y-6 py-2 md:py-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wider text-site-orange">
            Account
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-wide">
            Settings
          </h1>
          <p className="mt-2 max-w-lg text-sm text-charcoal-700/70 dark:text-concrete-200/70">
            Keep your account secure by changing your password regularly.
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-lg dark:border-white/10 dark:bg-charcoal-900">
          <div className="mb-5 flex items-start gap-3">
            <KeyRound className="mt-0.5 h-5 w-5 text-site-orange" />
            <div>
              <h2 className="text-lg font-semibold">Change password</h2>
              <p className="mt-1 text-sm text-charcoal-700/60 dark:text-concrete-200/60">
                Enter your current password before choosing a new one.
              </p>
            </div>
          </div>
          <ChangePasswordForm />
        </div>
      </section>
    </>
  );
}
