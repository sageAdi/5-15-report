"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

const navItems = [
  {
    href: "/",
    label: "Home",
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
        />
      </svg>
    ),
  },
  {
    href: "/daily-entry",
    label: "Daily Entries",
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
        />
      </svg>
    ),
  },
  {
    href: "/weekly-review",
    label: "Weekly Review",
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
  {
    href: "/history",
    label: "History",
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [activeRequests, setActiveRequests] = useState(0);
  const isLoginPage = pathname === "/login" || pathname.startsWith("/auth/");

  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      setActiveRequests((prev) => prev + 1);
      try {
        return await originalFetch(...args);
      } finally {
        setActiveRequests((prev) => Math.max(0, prev - 1));
      }
    };
    return () => {
      window.fetch = originalFetch;
    };
  }, []);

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
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Sidenav */}
      <aside className="fixed bottom-0 left-0 top-0 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        {/* Branding */}
        <div className="flex h-16 items-center px-6 border-b border-slate-100">
          <Link
            href="/"
            className="flex items-center gap-3 transition-colors hover:text-brand-600"
          >
            <img src="/logo.svg" alt="LogBridge Logo" className="h-8 w-8 rounded-lg shrink-0" />
            <span className="text-xl font-semibold text-slate-900">
              LogBridge
            </span>
          </Link>
        </div>

        {/* Navigation Links */}
        {email && (
          <nav className="flex-1 space-y-1 py-6">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-testid={`nav-${item.href.slice(1) || "home"}`}
                  className={`flex items-center border-l-2 py-3 px-5 text-sm font-medium transition-all ${
                    isActive
                      ? "border-brand-600 text-brand-600 bg-brand-50/40 font-semibold"
                      : "border-transparent text-slate-600 hover:border-slate-300 hover:bg-slate-50/60 hover:text-brand-600"
                  }`}
                >
                  <span className={`transition-colors ${isActive ? "text-brand-600" : "text-slate-400 group-hover:text-brand-600"}`}>
                    {item.icon}
                  </span>
                  <span className="ml-3">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Profile / Bottom alignment */}
        {email && (
          <div className="border-t border-slate-200 p-4">
            <div className="flex items-center gap-3">
              <div
                title={email}
                className="flex h-9 w-9 select-none items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
              >
                {email[0].toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {displayName ?? email.split("@")[0]}
                </p>
                <p className="truncate text-xs text-slate-500">{email}</p>
              </div>
            </div>
            <button
              type="button"
              data-testid="sign-out"
              onClick={handleSignOut}
              className="mt-4 w-full rounded-lg border border-slate-200 bg-white py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-red-600 hover:border-red-200"
            >
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Top Bar */}
      <header className="fixed left-0 right-0 top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 transition-colors hover:text-brand-600"
        >
          <img src="/logo.svg" alt="LogBridge Logo" className="h-7 w-7 rounded-lg shrink-0" />
          <span className="text-lg font-bold text-slate-900">
            LogBridge
          </span>
        </Link>
        {email && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500 max-w-[120px] truncate">
              {displayName ?? email}
            </span>
            <button
              type="button"
              data-testid="mobile-sign-out"
              onClick={handleSignOut}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar */}
      {email && (
        <nav className="fixed bottom-0 left-0 right-0 z-20 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 md:hidden">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center flex-1 h-full py-1 text-[10px] font-medium transition-colors ${
                  isActive ? "text-brand-600" : "text-slate-500 hover:text-brand-600"
                }`}
              >
                <div className={`mb-0.5 ${isActive ? "text-brand-600" : "text-slate-400"}`}>
                  {item.icon}
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Main Content Area */}
      <div className="flex flex-col md:pl-60">
        <main className="mx-auto w-full max-w-7xl px-6 py-8 pb-24 md:pb-8 pt-24 md:pt-8">
          {children}
        </main>
      </div>

      {/* Custom Global API Loaders */}
      {activeRequests > 0 && (
        <>
          {/* Top Progress Loading Line */}
          <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-slate-100/50">
            <div className="animate-progress-loading" />
          </div>

          {/* Floating Glassmorphic Sync Card */}
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border border-slate-200 bg-white/90 backdrop-blur-md px-4 py-3 shadow-xl animate-pulse">
            <div className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-brand-600"></span>
            </div>
            <span className="text-xs font-semibold text-slate-700">Syncing with LogBridge...</span>
          </div>
        </>
      )}
    </div>
  );
}

