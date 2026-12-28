"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { SvgIcon } from "@/components/svg-icon";
import { Button } from "@/components/ui/button";

const navItems = [
  {
    href: "/",
    label: "Home",
    iconSrc: "/icons/home.svg",
  },
  {
    href: "/daily-entry",
    label: "Log Work",
    iconSrc: "/icons/daily-entries.svg",
  },
  {
    href: "/weekly-review",
    label: "Weekly Report",
    iconSrc: "/icons/weekly-review.svg",
  },
  {
    href: "/history",
    label: "History",
    iconSrc: "/icons/history.svg",
  },
  {
    href: "/settings",
    label: "Settings",
    iconSrc: "/icons/settings.svg",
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
                    <SvgIcon src={item.iconSrc} className="h-5 w-5" />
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
              <Button
                variant="ghost"
                size="icon"
                data-testid="sign-out"
                aria-label="Sign out"
                title="Sign out"
                onClick={handleSignOut}
                className="shrink-0 text-muted-foreground hover:bg-red-50 hover:text-red-600"
              >
                <SvgIcon src="/icons/logout.svg" className="h-5 w-5" />
              </Button>
            </div>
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
            <Button
              variant="ghost"
              size="icon"
              data-testid="mobile-sign-out"
              aria-label="Sign out"
              title="Sign out"
              onClick={handleSignOut}
              className="text-muted-foreground hover:bg-red-50 hover:text-red-600"
            >
              <SvgIcon src="/icons/logout.svg" className="h-5 w-5" />
            </Button>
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
                  <SvgIcon src={item.iconSrc} className="h-5 w-5" />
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

