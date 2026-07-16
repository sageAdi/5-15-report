"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

const navItems = [
  { href: "/daily-entry", label: "Daily Entry" },
  { href: "/weekly-review", label: "Weekly Review" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const isLoginPage = pathname === "/login" || pathname.startsWith("/auth/");

  useEffect(() => {
    if (isLoginPage) return;

    const supabase = createSupabaseBrowserClient();

    void supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
      const meta = data.user?.user_metadata;
      setDisplayName(
        (meta?.full_name as string | undefined) ||
          (meta?.name as string | undefined) ||
          data.user?.email?.split("@")[0] ||
          null
      );
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? null);
      const meta = session?.user?.user_metadata;
      setDisplayName(
        (meta?.full_name as string | undefined) ||
          (meta?.name as string | undefined) ||
          session?.user?.email?.split("@")[0] ||
          null
      );
    });

    return () => subscription.unsubscribe();
  }, [isLoginPage]);

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  if (isLoginPage) {
    return <main>{children}</main>;
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div>
            <Link href="/" className="text-lg font-semibold text-brand-700">
              5-15 Report
            </Link>
            {(displayName || email) && (
              <p className="text-sm text-slate-500">{displayName ?? email}</p>
            )}
          </div>
          {email && (
            <nav className="flex items-center gap-4">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  data-testid={`nav-${item.href.slice(1)}`}
                  className={`text-sm font-medium ${
                    pathname === item.href ? "text-brand-700" : "text-slate-600 hover:text-brand-600"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <button
                type="button"
                data-testid="sign-out"
                onClick={handleSignOut}
                className="btn-secondary"
              >
                Sign out
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
