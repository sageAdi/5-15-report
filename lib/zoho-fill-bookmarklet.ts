import { readFileSync } from "node:fs";
import { join } from "node:path";

function minifyZohoFillSource(source: string): string {
  return source
    .replace(/^\/\*\*[\s\S]*?\*\/\s*/, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}();,:<>]=?)\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

/** Build a javascript: bookmarklet from public/zoho-fill.js (server-only). */
export function buildZohoFillBookmarklet(): string {
  const sourcePath = join(process.cwd(), "public/zoho-fill.js");
  const source = readFileSync(sourcePath, "utf8");
  const compact = minifyZohoFillSource(source);
  return `javascript:${encodeURIComponent(compact)}`;
}

export function getZohoFillSource(): string {
  const sourcePath = join(process.cwd(), "public/zoho-fill.js");
  return readFileSync(sourcePath, "utf8");
}
