"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestAccountAction } from "@/actions/auth-actions";

export function RequestAccountForm({ onClose }: { onClose?: () => void }) {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const res = await requestAccountAction(formData);
    setLoading(false);

    if (res?.error) {
      setError(res.error);
    } else {
      setSubmitted(true);
      onClose?.();
    }
  }

  if (submitted) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-center text-sm text-green-800">
        Access request submitted! Your administrator will review your details and contact you.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-charcoal-700">Full Name</label>
        <Input name="name" required placeholder="John Doe" />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal-700">Work Email</label>
        <Input name="email" type="email" required placeholder="john@company.com" />
      </div>
      <div>
        <label className="block text-sm font-medium text-charcoal-700">Department / Role</label>
        <Input name="reason" placeholder="e.g. Site QA/QC Engineer" />
      </div>
      {error && <p className="text-sm text-site-red">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Sending Request..." : "Request Account Access"}
      </Button>
    </form>
  );
}
