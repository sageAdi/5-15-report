"use client";

import { useEffect, useState } from "react";
import type { User, UserRole } from "@/types";
import { SvgIcon } from "@/components/svg-icon";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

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
    return <p className="text-sm text-muted-foreground">Loading settings...</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manager details and timezone are used for report generation and Outlook drafts."
      />

      <Card className="shadow-sm">
      <CardContent className="pt-6">
      <form onSubmit={handleSubmit} className="space-y-4" data-testid="settings-form">
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input
            id="full_name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            required
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <Select value={form.role} onValueChange={(value) => setForm({ ...form, role: value as UserRole })}>
              <SelectTrigger id="role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="developer">Developer</SelectItem>
                <SelectItem value="manager">Reporting manager</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="timezone">Timezone</Label>
            <Input
              id="timezone"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              required
            />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="manager_name">Manager name</Label>
            <Input
              id="manager_name"
              value={form.manager_name}
              onChange={(e) => setForm({ ...form, manager_name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="manager_email">Manager email</Label>
            <Input
              id="manager_email"
              type="email"
              value={form.manager_email}
              onChange={(e) => setForm({ ...form, manager_email: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cc_list">CC list (comma-separated)</Label>
          <Input
            id="cc_list"
            value={form.cc_list}
            onChange={(e) => setForm({ ...form, cc_list: e.target.value })}
            placeholder="colleague@company.com, team@company.com"
          />
        </div>

        {/* GitHub credentials */}
        <Separator />
        <div className="space-y-4">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-secondary-foreground">GitHub integration</h3>
            <p className="text-xs text-muted-foreground">
              Used to fill the Weekly Entry tab on the Log Work page from your commits.{" "}
              <a
                href="https://github.com/settings/tokens/new?description=5-15+report&scopes=repo"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-brand-800"
              >
                Create a Personal Access Token
              </a>{" "}
              with <code className="rounded bg-muted px-1 text-xs">repo</code> scope (classic token works fine).
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="github_username">GitHub username</Label>
              <Input
                id="github_username"
                value={form.github_username}
                onChange={(e) => setForm({ ...form, github_username: e.target.value })}
                placeholder="your-github-handle"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="github_pat">Personal Access Token</Label>
              <div className="relative">
                <Input
                  id="github_pat"
                  type={showPat ? "text" : "password"}
                  className="pr-12"
                  value={form.github_pat}
                  onChange={(e) => setForm({ ...form, github_pat: e.target.value })}
                  placeholder="ghp_••••••••••••••••••"
                  autoComplete="off"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={showPat ? "Hide token" : "Show token"}
                  title={showPat ? "Hide token" : "Show token"}
                  className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setShowPat((v) => !v)}
                >
                  <SvgIcon src={showPat ? "/icons/eye-off.svg" : "/icons/eye.svg"} className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {message && <p className="mr-auto text-sm text-brand-700">{message}</p>}
          <Button type="submit" data-testid="save-settings">
            Save settings
          </Button>
        </div>
      </form>
      </CardContent>
      </Card>
    </div>
  );
}
