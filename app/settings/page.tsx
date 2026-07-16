"use client";

import { useEffect, useState } from "react";
import type { User, UserRole } from "@/types";

export default function SettingsPage() {
  const [form, setForm] = useState({
    full_name: "",
    role: "developer" as UserRole,
    timezone: "Asia/Kolkata",
    manager_name: "",
    manager_email: "",
    cc_list: "",
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const response = await fetch("/api/settings");
      const data = await response.json();
      if (data.user) {
        const user = data.user as User;
        setForm({
          full_name: user.full_name,
          role: user.role,
          timezone: user.timezone,
          manager_name: user.manager_name ?? "",
          manager_email: user.manager_email ?? "",
          cc_list: (user.cc_list ?? []).join(", "),
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);

    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        cc_list: form.cc_list
          .split(",")
          .map((email) => email.trim())
          .filter(Boolean),
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      setMessage(error.error ?? "Failed to save settings");
      return;
    }

    setMessage("Settings saved");
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Loading settings...</p>;
  }

  return (
    <div className="space-y-6">
      <section className="card">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manager details and timezone are used for report generation and Outlook drafts.
        </p>
      </section>

      <form onSubmit={handleSubmit} className="card space-y-4" data-testid="settings-form">
        <div>
          <label className="label" htmlFor="full_name">Full name</label>
          <input
            id="full_name"
            className="input"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            required
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="role">Role</label>
            <select
              id="role"
              className="input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
            >
              <option value="developer">Developer</option>
              <option value="manager">Reporting manager</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="timezone">Timezone</label>
            <input
              id="timezone"
              className="input"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              required
            />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="manager_name">Manager name</label>
            <input
              id="manager_name"
              className="input"
              value={form.manager_name}
              onChange={(e) => setForm({ ...form, manager_name: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="manager_email">Manager email</label>
            <input
              id="manager_email"
              type="email"
              className="input"
              value={form.manager_email}
              onChange={(e) => setForm({ ...form, manager_email: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="cc_list">CC list (comma-separated)</label>
          <input
            id="cc_list"
            className="input"
            value={form.cc_list}
            onChange={(e) => setForm({ ...form, cc_list: e.target.value })}
            placeholder="colleague@company.com, team@company.com"
          />
        </div>
        <button type="submit" data-testid="save-settings" className="btn-primary">
          Save settings
        </button>
        {message && <p className="text-sm text-brand-700">{message}</p>}
      </form>
    </div>
  );
}
