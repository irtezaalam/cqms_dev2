"use client";

import { useState, useTransition } from "react";
import { addProjectMember } from "@/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function AddMemberForm({ projectId }: { projectId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"QC" | "PIC" | "PROJECT_MANAGER" | "ADMIN">("PIC");
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        await addProjectMember({ projectId, email, role, trade: trade || undefined });
        setEmail("");
        setTrade("");
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not add member.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium">Existing user&apos;s email</label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@company.com"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium">Role on this project</label>
        <Select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="QC">QC</option>
          <option value="PIC">PIC</option>
          <option value="PROJECT_MANAGER">Project Manager</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </div>
      {role === "PIC" && (
        <div>
          <label className="mb-1 block text-xs font-medium">Trade (optional)</label>
          <Input value={trade} onChange={(e) => setTrade(e.target.value)} placeholder="e.g. Electrical" />
        </div>
      )}
      <Button type="submit" size="sm" disabled={isPending}>
        {isPending ? "Adding…" : "Add member"}
      </Button>
      {error && <p className="w-full text-sm text-site-red">{error}</p>}
      {success && <p className="w-full text-sm text-site-green">Member added.</p>}
    </form>
  );
}
