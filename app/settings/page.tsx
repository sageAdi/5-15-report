"use client";

import { useEffect, useState } from "react";
import type { User, UserRole } from "@/types";
import { PageHeader } from "@/components/page-header";

export default function SettingsPage() {
  const [form, setForm] = useState({
    full_name: "",
    role: "developer" as UserRole,
    timezone: "Asia/Kolkata",
    manager_name: "",
    manager_email: "",
    cc_list: "",
    github_username: "",
    github_pat: "",
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [showPat, setShowPat] = useState(false);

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
          github_username: user.github_username ?? "",
          github_pat: user.github_pat ?? "",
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
        github_username: form.github_username.trim() || null,
        github_pat: form.github_pat.trim() || null,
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
      <PageHeader
        title="Settings"
        description="Manager details and timezone are used for report generation and Outlook drafts."
      />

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

        {/* GitHub credentials */}
        <div className="border-t border-slate-100 pt-4 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-1">GitHub integration</h3>
            <p className="text-xs text-slate-500">
              Used to fill the Weekly Entry tab on the Log Work page from your commits.{" "}
              <a
                href="https://github.com/settings/tokens/new?description=5-15+report&scopes=repo"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-600 underline hover:text-brand-800"
              >
                Create a Personal Access Token
              </a>{" "}
              with <code className="bg-slate-100 px-1 rounded text-xs">repo</code> scope (classic token works fine).
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="github_username">GitHub username</label>
              <input
                id="github_username"
                className="input"
                value={form.github_username}
                onChange={(e) => setForm({ ...form, github_username: e.target.value })}
                placeholder="your-github-handle"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="label" htmlFor="github_pat">Personal Access Token</label>
              <div className="relative">
                <input
                  id="github_pat"
                  type={showPat ? "text" : "password"}
                  className="input pr-20"
                  value={form.github_pat}
                  onChange={(e) => setForm({ ...form, github_pat: e.target.value })}
                  placeholder="ghp_••••••••••••••••••"
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-700 px-1"
                  onClick={() => setShowPat((v) => !v)}
                >
                  {showPat ? "Hide" : "Show"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <button type="submit" data-testid="save-settings" className="btn-primary">
          Save settings
        </button>
        {message && <p className="text-sm text-brand-700">{message}</p>}
      </form>
    </div>
  );
}
