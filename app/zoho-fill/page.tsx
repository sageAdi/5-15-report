"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";

export default function ZohoFillInstallPage() {
  const [bookmarklet, setBookmarklet] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/zoho-timesheet/bookmarklet")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Failed to load bookmarklet");
        setBookmarklet(result.bookmarklet);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function copyBookmarklet() {
    if (!bookmarklet) return;
    try {
      await navigator.clipboard.writeText(bookmarklet);
      setMessage("Copied. Paste it as a bookmark URL in Chrome Bookmark manager.");
    } catch {
      setMessage("Could not copy — select and copy the text below manually.");
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="space-y-4 mb-6">
        <Link href="/weekly-review" className="text-sm text-brand-700 underline">
          ← Back to Weekly Review
        </Link>
        <PageHeader
          title="Install Zoho fill bookmark"
          description="Use a bookmark instead — it only runs when you click it on the Weekly Log page."
        />
      </div>

      <section className="card space-y-4">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>
            In Weekly Review: <strong>Generate Zoho draft</strong> → <strong>Copy JSON</strong>
          </li>
          <li>
            Click <strong>Copy bookmarklet</strong> below
          </li>
          <li>
            Chrome → Bookmarks → Bookmark manager → ⋮ → <strong>Add new bookmark</strong>
          </li>
          <li>
            Name: <code className="rounded bg-slate-100 px-1">Fill Zoho</code>
          </li>
          <li>
            URL: paste (must start with <code className="rounded bg-slate-100 px-1">javascript:</code>)
          </li>
          <li>
            Open Zoho <strong>Weekly Log</strong> → click the <strong>Fill Zoho</strong> bookmark →
            paste JSON if asked → Fill → review → Save in Zoho
          </li>
        </ol>

        {error && <p className="text-sm text-red-700">{error}</p>}

        <button
          type="button"
          className="btn-primary"
          onClick={copyBookmarklet}
          disabled={!bookmarklet}
        >
          {bookmarklet ? "Copy bookmarklet" : "Loading…"}
        </button>

        {message && <p className="text-sm text-brand-700">{message}</p>}

        {bookmarklet && (
          <textarea
            className="input min-h-24 font-mono text-xs"
            readOnly
            value={bookmarklet}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
      </section>
    </main>
  );
}
