"use client";

import { createUser } from "@/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Check, Copy } from "lucide-react";
import { useState, useTransition } from "react";

export function UserForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"QC" | "PIC" | "PROJECT_MANAGER" | "ADMIN">(
    "PIC",
  );
  const [setupUrl, setSetupUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const result = await createUser({ name, email, role });
        setName("");
        setEmail("");
        setSetupUrl(result.setupUrl);
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create user.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="mb-1 block text-sm font-medium">Name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Email</label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Role</label>
        <Select
          value={role}
          onChange={(e) => setRole(e.target.value as typeof role)}
        >
          <option value="QC">QC</option>
          <option value="PIC">PIC</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </div>
      {error && <p className="text-sm text-site-red">{error}</p>}
      {success && setupUrl && <SetupLink url={setupUrl} />}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creating…" : "Create user"}
      </Button>
    </form>
  );
}

function SetupLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <div className="space-y-2 rounded-md border border-site-green/20 bg-site-green/10 p-3 text-sm text-site-green">
      <p>
        User created. Share this setup link with them. It expires in 24 hours.
      </p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={url}
          className="min-w-0 bg-white text-xs dark:bg-charcoal-900"
        />
        <Button type="button" size="sm" variant="outline" onClick={copyLink}>
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}
