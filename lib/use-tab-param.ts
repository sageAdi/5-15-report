"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Keeps the active tab in the `?tab=` query param so it survives refresh and can be linked to.
 * The default tab is left out of the URL. Unknown values fall back to the default.
 * Components using this must render inside a <Suspense> boundary (Next.js useSearchParams rule).
 */
export function useTabParam<T extends string>(
  tabs: readonly T[],
  defaultTab: T
): [T, (tab: T) => void] {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const param = searchParams.get("tab");
  const activeTab = tabs.includes(param as T) ? (param as T) : defaultTab;

  const setTab = useCallback(
    (tab: T) => {
      const params = new URLSearchParams(searchParams.toString());
      if (tab === defaultTab) params.delete("tab");
      else params.set("tab", tab);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname, defaultTab]
  );

  return [activeTab, setTab];
}
