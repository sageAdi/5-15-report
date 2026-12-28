# Font choice for LogBridge: is Inter the right sans?

Researched 2026-12-28 against Next.js 15.5.25 (installed), Inter 4.001, Geist 1.8/1.9, IBM Plex Sans 3.201, Source Sans 3 3.052, Public Sans 2.001 and Atkinson Hyperlegible Next 2.001.

## TL;DR

Keep Inter. It was designed for "detailed user interfaces" ([rsms.me/inter][inter-site]). It has the tallest x-height of the candidates, and its `tnum` feature works with `tabular-nums`, which also makes the colon in HH:MM tabular. That covers all three kinds of text in the app. Don't add a monospace font: take `font-mono` off the report editor (it is prose) and the timesheet cells (Inter's tabular figures already align them). One catch: the Inter that `next/font/google` serves has had all of its `cv`/`ss`/`zero` features removed, and it has no `opsz` axis unless you ask for one. So a `font-feature-settings: "ss02"` or `"cv11"` line does nothing today. If you want I/l/0 told apart, self-host the upstream InterVariable with `next/font/local`.

## Comparison table

Metrics and features come from the latin-subset woff2 files that the Google Fonts CSS2 API serves. These are the files `next/font/google` downloads at build time. I read them with fontTools and checked the shaping with HarfBuzz (see [How this was verified](#how-this-was-verified)). "Upstream" means the designer's own build.

| | **Inter** (current) | **Geist** | **IBM Plex Sans** | **Source Sans 3** | **Public Sans** | **Atkinson Hyperlegible Next** (added) | **system-ui** |
|---|---|---|---|---|---|---|---|
| Stated purpose | UI, "workhorse" [1] | "interfaces and body copy" [5] | "UI environments" [7] | "UI environments" [8] | "longform reading and neutral UI" [9] | low vision / everyday readers [10] | native UI, "not for typesetting large paragraphs" [14] |
| x-height / em | **0.546** | 0.530 | 0.516 | 0.478 | 0.517 | 0.496 | varies by OS |
| I / l / 1 by default | I and l identical | I and l identical | **I serifed, l tailed** | l slightly tailed | I and l identical | **I serifed, l tailed** | varies |
| Disambiguation via features | `ss02` (I, l, slashed 0), `cv05`, `cv08`, `zero`, **upstream only** | `ss03` (l), `ss05` (I), `ss09` (1, 0), **npm build only** | not needed | none | none | not needed (slashed 0 by default) | n/a |
| Optical size | `opsz` 14–32 (must be requested) | no | no (has `wdth` 75–100) | no | no | no | SF Pro yes (unverified for others) |
| Figures by default | proportional | proportional | **tabular** (no `pnum` on GF) | **tabular** | proportional | proportional | varies |
| `tnum` / `tabular-nums` works | yes, colon too | yes, colon stays proportional | no-op (already tabular) | no-op (already tabular) | yes | yes | unknown |
| Italic on Google Fonts | yes | **no** (npm package has italics) | yes | yes | yes | yes | yes |
| `next/font/google` | yes (opsz, wght) | yes (wght) or `geist` npm | yes (wdth, wght) | yes (wght) | yes (wght) | yes (wght 200–800) | none needed |
| Latin woff2, wght only | 48 KB (73 KB with opsz) | 29 KB (npm: 70 KB, not subset) | 40 KB (60 KB with wdth) | 29 KB | 27 KB | 34 KB | 0 KB |
| License | OFL 1.1 | OFL 1.1 | OFL 1.1 | OFL 1.1 | OFL 1.1 (+ USWDS terms) | OFL 1.1 (on Google Fonts) | OS-bundled |
| Mono companion | none from the designer | Geist Mono | IBM Plex Mono | Source Code Pro | none | Atkinson Hyperlegible Mono | `ui-monospace` |
| Maintenance | active | active | active | active | "not currently being actively developed" [9] | released 2025 [10] | n/a |

## Findings by criterion

### 1. Legibility at small UI sizes

- **x-height.** Inter's "text" designs have "a tall x-height to aid in legibility of lower-case text" ([rsms.me/inter][inter-site]). Measured from OS/2 `sxHeight`, Inter is the tallest at 0.546 em. Then come Geist (0.530), Public Sans (0.517), Plex Sans (0.516), Atkinson Next (0.496) and Source Sans 3 (0.478). At 12–14 px, Source Sans 3 and Atkinson Next will look about 10–13% smaller than Inter at the same `font-size`.
- **Telling letters apart.** I rendered the default glyphs of each font at 12/14/20/44 px:
  - Inter, Geist and Public Sans draw capital I and lowercase l as the same plain vertical bar.
  - IBM Plex Sans and Atkinson Hyperlegible Next give I serifs and l a tail by default.
  - Atkinson Next also slashes its zero by default.
  - Braille Institute says Atkinson's letters were designed to be unambiguous and shows B8, O0 and 1Iil as example groups ([brailleinstitute.org/freefont][atkinson]).
- **Inter's fixes need features that `next/font/google` removes.** Upstream Inter has `ss02`, "an alternate glyph set that increases visual difference between similar-looking characters" ([rsms.me/inter][inter-site]). Shaping the upstream file with HarfBuzz confirms that `ss02` gives `I.1` (serifed), `l.ss02` (tailed) and `zero.slash`. `cv05`+`cv08` cover I and l without the zero, and `zero` covers the zero alone. The Google Fonts Inter (also checked in this repo's own `.next/static/media` build output) only has `calt ccmp dnom frac locl numr pnum tnum`. All the `cv`, `ss`, `zero` and `case` features are gone. Upstream InterVariable from rsms.me and `ofl/inter` in the google/fonts repo both still have the full set. So the API removes them when it serves the font.
- **Optical size.** Inter 4 added Display designs "assigned to an `opsz` variable-font axis" ([Inter v4.0 release][inter-v4]). The axis runs from 14 to 32 (read from the font's `fvar`, and listed the same way in `node_modules/next/.../font-data.json`). `next/font` includes "only the font weight" by default, to keep files small ([next/font `axes`][next-font]). So the build today has **no `opsz` axis**: it is the opsz=14 text design, which is what you want for 12–16 px UI text anyway. You need `axes: ['opsz']` only if you want headings (24–48 px in DESIGN.md) to switch to the tighter display design. `font-optical-sizing` defaults to `auto`, so the browser uses the axis once it is loaded ([MDN font-optical-sizing][mdn-opsz]). That costs about 25 KB (48 KB → 73 KB, latin).
- **WCAG** does not require a particular typeface. The Text Spacing understanding doc only notes that "a user may need to change to a wider font family than the author has set" ([W3C, Understanding 1.4.12][wcag-1412]). Font choice is therefore a legibility judgement, not an AA compliance item. The 10–11 px uppercase labels in the app (for example `app/page.tsx`, `components/app-shell.tsx`) are a bigger small-size risk than the typeface itself.

### 2. Tabular figures and OpenType features

- `font-variant-numeric: tabular-nums` turns on the OpenType `tnum` feature, and `slashed-zero` turns on `zero` ([MDN font-variant-numeric][mdn-fvn]).
- **Inter (Google build):** has `tnum`. With it, the digits switch to `*.tf` glyphs that are all 1328 units wide, and the colon becomes `colon.case.tf`. HH:MM values like `08:30` and `11:11` therefore line up character by character. `zero` is not available in this build.
- **Geist:** has `tnum` (digits 600 units wide), but the colon stays proportional. The Google build has no stylistic sets. The `geist` npm package (v1.10.0) has `ss01`–`ss11`, where `ss03` = l, `ss05` = I and `ss09` = 1 and 0 (per HarfBuzz).
- **IBM Plex Sans and Source Sans 3 (Google builds):** all digits are already the same width (600 and 472 units) and neither has a `tnum` feature. `tabular-nums` does nothing, but the result is still tabular. Plex Sans on Google Fonts has no `pnum`, so you can't get proportional figures in prose.
- **Public Sans and Atkinson Next:** proportional by default, and `tnum` works.
- **`next/font` has no font-feature option.** Its option table lists `src, weight, style, subsets, axes, display, preload, fallback, adjustFontFallback, variable, declarations` ([next/font reference][next-font]). Features have to be set in CSS (`font-feature-settings` or `font-variant-numeric`).

### 3. Readability for editing multi-paragraph prose

- Inter, Plex Sans, Source Sans 3 and Public Sans all ship true italics on Google Fonts (`font-data.json`). Geist on Google Fonts does not, though the npm package does. Public Sans explicitly targets "longform reading", with "narrower characters ... to help with reading flow, especially in longer texts" ([uswds/public-sans][public-sans]).
- `system-ui`: MDN says it is "not for typesetting large paragraphs of text ... For large paragraphs, use `sans-serif` or some other non-UI font family instead" ([MDN font-family][mdn-ff]). That rules it out for the daily notes and report editor.
- **Monospace for prose.** Vercel describes Geist Mono as prioritizing "readability in code and tabular content" ([vercel.com/font][vercel-font]). Braille Institute positions Atkinson Mono for "table-based and coding environments" ([brailleinstitute.org/freefont][atkinson]). Neither designer positions its mono for prose. The 5-15 report is prose with four section headings, so `font-mono` on that textarea goes against the type's intended use, and every line holds fewer characters. *I found no primary source that measures the readability cost of mono for prose. Treat that part as a design judgement, unverified.*

### 4. Availability, variable support and file size

- `next/font/google` downloads CSS and fonts at build time and self-hosts them, and "No requests are sent to Google by the browser". Next.js recommends variable fonts ([next/font][next-font]). Every candidate is a variable font on Google Fonts except IBM Plex Mono (static weights only, per `font-data.json`).
- Sizes below are the latin-subset woff2, normal style, fetched from the CSS2 API on 2026-12-28:
  - Inter: 48 KB wght-only, or 73 KB with opsz.
  - Geist: 29 KB.
  - Plex Sans: 40 KB, or 60 KB with wdth.
  - Source Sans 3: 29 KB.
  - Public Sans: 27 KB.
  - Atkinson Next: 34 KB.
  - Monos: Geist Mono 23 KB, Plex Mono 10 KB per static weight, Source Code Pro 22 KB, JetBrains Mono 40 KB, Atkinson Mono 18 KB.
- **Getting Inter with all features.** I subset upstream `InterVariable.woff2` (352 KB, full charset) to the same Latin range with `pyftsubset --layout-features='*'`. That gives 105 KB with opsz, or 68 KB after pinning opsz=14. Both keep `cv01`–`cv13`, `ss01`–`ss08` and `zero`. Load it with `next/font/local`.
- **The `geist` npm package** wraps `next/font/local` around `Geist-Variable.woff2` (`dist/sans.js`). That file is 70 KB and not subset, but it keeps all of Geist's stylistic sets and has a separate italic variable file.
- The Next.js docs' `axes` example uses `axes: ['slnt']` for Inter ([next/font][next-font]). The installed `font-data.json` lists only `opsz` and `wght` for Inter, so that example is out of date for Inter 4.

### 5. License

Every candidate is under the SIL Open Font License 1.1:
- Inter ([rsms.me/inter][inter-site])
- Geist ([vercel/geist-font][geist-repo]; `geist` npm `"license": "OFL-1.1"`)
- IBM Plex ([IBM/plex][plex])
- Source Sans 3 ([adobe-fonts/source-sans][source-sans])
- Public Sans, which adds USWDS terms ([uswds/public-sans][public-sans])
- Atkinson Hyperlegible Next and Mono, as distributed by Google Fonts ([google/fonts OFL.txt][gf-atk])

Braille Institute's own download uses a separate EULA ([brailleinstitute.org/freefont][atkinson]). None of these licenses limits web embedding in this app.

### 6. Monospace companion: does the app need one?

- **Timesheet grid and minute inputs.** These hold digits, a colon and totals. With Inter's `tnum`, both digits and colon are fixed width, which is exactly what `font-mono` was providing. A mono adds about 20–40 KB and a second typeface that only shows up in number cells. *Not needed.*
- **Report editor.** This is prose, so mono is the wrong tool (see criterion 3). *Not needed.*
- **If one is wanted later** (for example for code-like IDs):
  - Geist Mono has a tall x-height (0.530) close to Inter's, slashes its zero by default, and Vercel says it targets "tabular content" ([vercel.com/font][vercel-font]).
  - JetBrains Mono (0.550) is the closest x-height match to Inter.
  - Inter has no official mono.
  - Until then, Tailwind's default `font-mono` stack (`ui-monospace, SFMono-Regular, ...`) is fine for occasional use.

## Recommendation for this app

1. **Sans: keep Inter** with `next/font/google` as it is now (`subsets: ["latin"], variable: "--font-sans", display: "swap"`). Of the candidates, it has the largest x-height, designer-stated UI intent, working `tnum` that includes the colon, true italics and active maintenance. Nothing in the sources makes a case for switching:
   - IBM Plex Sans is the only Google-hosted option that tells I and l apart by default and has tabular digits by default. But it has a smaller x-height, and it can't do proportional figures in prose.
   - Atkinson Hyperlegible Next is the accessibility-first alternative (I/l/0 distinct by default). Its x-height is smaller and it covers Latin only. Consider it only if low-vision users become a real audience.
2. **Mono: don't add one.**
3. **Drop `font-mono`:**
   - In `app/weekly-review/page.tsx:273` (report textarea), drop `font-mono` and use plain `font-sans text-sm leading-relaxed` (or `leading-6`).
   - In `app/weekly-review/page.tsx:484, 488, 504, 508` and `components/zoho-constant-rows-editor.tsx:194, 200`, replace `font-mono tabular-nums` with `tabular-nums` alone. Right-align the number columns if they aren't already.
4. **`next/font` and CSS settings:**
   - Don't add `font-feature-settings: "cv11", "ss01"`, etc. while using `next/font/google`, because the served Inter doesn't contain those features. They would do nothing.
   - `axes: ['opsz']` is optional. It only changes headings of 20 px and up, and costs about 25 KB. Skip it unless the large DESIGN.md display sizes (36/48 px) start getting used.
   - Optional upgrade, if I/l/0 confusion matters (for example in project codes or task names):
     - Subset upstream `InterVariable.woff2` to Latin with all layout features kept.
     - Load it with `next/font/local` (`variable: "--font-sans"`, `weight: "100 900"`).
     - Then set `font-feature-settings: "ss02"` globally, or only on inputs and tables. Add `"cv11"` only if you want a single-storey a, which is purely a matter of taste.
     - This costs about 68 KB (opsz pinned) against today's 48 KB.

## Open questions and unverified items

- **Why the Google Fonts build drops Inter's `cv`/`ss`/`zero`.** I observed this directly in the served woff2 and in this repo's `.next` build. I found no Google Fonts document that states the removal policy. It may change in a future font version.
- **Whether the removal applies to every Google-hosted family** beyond Inter and Geist. I only checked these two against upstream builds.
- **System font features.** I didn't verify `tnum` or `opsz` support in the system-ui fonts (SF Pro, Segoe UI Variable, Roboto) from primary sources.
- **Mono for prose.** That mono is worse for multi-paragraph editing is a design judgement, not a measured result (see criterion 3).
- **Geist's purpose.** A WebFetch summary of the Geist GitHub README described Geist Sans as aimed at "headlines, logos, posters". That conflicts with vercel.com/font ("interfaces and body copy"). I couldn't load the raw README (404) to settle it, so I rely on vercel.com/font.
- **The 10–11 px uppercase labels.** Should they move up to the 12 px `label-sm` in DESIGN.md? That is a typography-scale question, separate from the choice of font.

## How this was verified

Scratch work, not committed:
- **Font files.** Downloaded latin-subset woff2 from `fonts.googleapis.com/css2` with a Chrome user agent (the same files `next/font/google` fetches), plus:
  - upstream `rsms.me/inter/font-files/InterVariable.woff2`
  - `google/fonts` `ofl/inter` and `ofl/geist` TTFs
  - the `geist@1.10.0` npm tarball
- **Metrics and features.** Read `head.unitsPerEm`, OS/2 `sxHeight`/`sCapHeight`, `fvar` axes, GSUB feature tags and digit advance widths with fontTools 4.60.2.
- **Shaping.** Checked what each feature does by shaping with uharfbuzz.
- **Specimens.** Rendered the default-glyph specimens with Pillow.
- **Installed font data.** Checked axes, weights and styles in `node_modules/next/dist/compiled/@next/font/dist/google/font-data.json` (Next 15.5.25).

## Sources

1. [inter-site]: https://rsms.me/inter/ (Inter: purpose, x-height, OpenType features, OFL)
2. [inter-v4]: https://github.com/rsms/inter/releases/tag/v4.0 (Inter 4.0: opsz axis, Inter Display)
3. https://rsms.me/inter/font-files/InterVariable.woff2 (upstream Inter variable font file, inspected)
4. https://github.com/google/fonts/tree/main/ofl/inter (Google Fonts' Inter source, full feature set, OFL)
5. [vercel-font]: https://vercel.com/font (Geist Sans "designed for interfaces and body copy"; Geist Mono "readability in code and tabular content")
6. [geist-repo]: https://github.com/vercel/geist-font (Geist license OFL 1.1, `npm i geist`)
7. [plex]: https://github.com/IBM/plex (Plex "designed to work well in user interface (UI) environments", OFL)
8. [source-sans]: https://github.com/adobe-fonts/source-sans (Source Sans "designed to work well in user interface (UI) environments", OFL, variable)
9. [public-sans]: https://github.com/uswds/public-sans (Public Sans goals, OFL plus USWDS terms, maintenance status)
10. [atkinson]: https://www.brailleinstitute.org/freefont/ (Atkinson Hyperlegible Next and Mono purpose and character differentiation)
11. [gf-atk]: https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblenext/OFL.txt (Atkinson Next OFL on Google Fonts; likewise `ofl/atkinsonhyperlegiblemono`, `ofl/geist`, `ofl/geistmono`, `ofl/ibmplexsans`, `ofl/ibmplexmono`, `ofl/sourcesans3`, `ofl/sourcecodepro`, `ofl/publicsans`, `ofl/jetbrainsmono`, all of which returned HTTP 200)
12. [next-font]: https://nextjs.org/docs/app/api-reference/components/font (next/font options, `axes` default, self-hosting, variable-font recommendation, Tailwind v3 setup)
13. [mdn-fvn]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric (`tabular-nums` → `tnum`, `slashed-zero` → `zero`)
14. [mdn-ff]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-family (`system-ui` not for large paragraphs)
15. [mdn-opsz]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-optical-sizing (`auto` initial value, enabled for fonts with `opsz`)
16. [wcag-1412]: https://www.w3.org/WAI/WCAG21/Understanding/text-spacing.html (WCAG 1.4.12; no typeface requirement)
17. https://fonts.googleapis.com/css2 (Google Fonts CSS2 API; source of the inspected latin woff2 files, URLs under `fonts.gstatic.com/s/<family>/`)

[inter-site]: https://rsms.me/inter/
[inter-v4]: https://github.com/rsms/inter/releases/tag/v4.0
[vercel-font]: https://vercel.com/font
[geist-repo]: https://github.com/vercel/geist-font
[plex]: https://github.com/IBM/plex
[source-sans]: https://github.com/adobe-fonts/source-sans
[public-sans]: https://github.com/uswds/public-sans
[atkinson]: https://www.brailleinstitute.org/freefont/
[gf-atk]: https://github.com/google/fonts/blob/main/ofl/atkinsonhyperlegiblenext/OFL.txt
[next-font]: https://nextjs.org/docs/app/api-reference/components/font
[mdn-fvn]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric
[mdn-ff]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-family
[mdn-opsz]: https://developer.mozilla.org/en-US/docs/Web/CSS/font-optical-sizing
[wcag-1412]: https://www.w3.org/WAI/WCAG21/Understanding/text-spacing.html
