"use client";

import { FormEvent, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const origin = window.location.origin;
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${origin}/auth/callback`,
        },
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send magic link");
    }

    setLoading(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <img src="/logo.svg" alt="LogBridge Logo" className="h-16 w-16 mb-3 rounded-xl shadow-sm" />
          <h1 className="text-2xl font-bold text-slate-900">LogBridge</h1>
          <p className="mt-1 text-sm text-slate-500">5-15 Status &amp; Timesheet Bridge</p>
        </div>
        <p className="text-center text-sm text-slate-600">
          Sign in with a magic link sent to your email.
        </p>

        {sent ? (
          <div className="mt-6 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700" data-testid="magic-link-sent">
            Check your email for a sign-in link. You can close this tab after you click it.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" data-testid="magic-link-form">
            <div>
              <label className="label" htmlFor="email">
                Work email
              </label>
              <input
                id="email"
                data-testid="login-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@company.com"
              />
            </div>
            <button
              type="submit"
              data-testid="send-magic-link"
              className="btn-primary w-full"
              disabled={loading || !email.trim()}
            >
              {loading ? "Sending..." : "Send magic link"}
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </form>
        )}
      </div>
    </div>
  );
}
