# Prefer local Playwright fill over Zoho API (bookmarklet fallback)

Zoho People API access is blocked for the developer role (error 7077), so timesheet automation uses a generated JSON draft plus a local headed Chromium session (Playwright) that fills Weekly Log in the user's browser profile. The app never clicks Save — the user reviews and saves in Zoho.

The Weekly Review **Fill in Zoho browser** button works only when the Next.js app runs locally (not on Vercel/cloud). Bookmarklet/userscript remain as a clipboard-based fallback.

## Status: Superseded (2026-12-28)

Playwright Fill and the bookmarklet/userscript fallback were removed. Neither worked reliably, and the Playwright path could not run on the deployed (Vercel) app. The Zoho tab now produces the draft and Copy JSON only; the user enters hours in Zoho manually.
