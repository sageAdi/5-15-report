# Prefer local Playwright fill over Zoho API (bookmarklet fallback)

Zoho People API access is blocked for the developer role (error 7077), so timesheet automation uses a generated JSON draft plus a local headed Chromium session (Playwright) that fills Weekly Log in the user's browser profile. The app never clicks Save — the user reviews and saves in Zoho.

The Weekly Review **Fill in Zoho browser** button works only when the Next.js app runs locally (not on Vercel/cloud). Bookmarklet/userscript remain as a clipboard-based fallback.
