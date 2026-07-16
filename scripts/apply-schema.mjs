#!/usr/bin/env node
/**
 * Applies supabase/migrations/001_initial_schema.sql using DATABASE_URL or
 * NEXT_PUBLIC_SUPABASE_URL + DATABASE_PASSWORD from .env / .env.local.
 *
 * Usage: node scripts/apply-schema.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const vars = {};
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

function buildCandidates(env) {
  if (env.DATABASE_URL) return [env.DATABASE_URL];

  const projectUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const password = env.DATABASE_PASSWORD;
  if (!projectUrl || !password) return [];

  const projectRef = new URL(projectUrl).hostname.split(".")[0];
  const encoded = encodeURIComponent(password);
  const region = env.SUPABASE_REGION || "ap-south-1";

  return [
    `postgresql://postgres:${encoded}@db.${projectRef}.supabase.co:5432/postgres?sslmode=require`,
    `postgresql://postgres.${projectRef}:${encoded}@aws-0-${region}.pooler.supabase.com:6543/postgres?sslmode=require`,
    `postgresql://postgres.${projectRef}:${encoded}@aws-0-${region}.pooler.supabase.com:5432/postgres?sslmode=require`,
  ];
}

const root = resolve(import.meta.dirname, "..");
const env = {
  ...loadEnvFile(resolve(root, ".env")),
  ...loadEnvFile(resolve(root, ".env.local")),
  ...process.env,
};

const migrationPath = resolve(root, "supabase/migrations/001_initial_schema.sql");
const sql = readFileSync(migrationPath, "utf8");
const candidates = buildCandidates(env);

if (!candidates.length) {
  console.error(
    "Missing DATABASE_URL, or NEXT_PUBLIC_SUPABASE_URL + DATABASE_PASSWORD.\n" +
      "Alternatively paste supabase/migrations/001_initial_schema.sql into the Supabase SQL Editor."
  );
  process.exit(1);
}

let lastError = "";
for (const connectionString of candidates) {
  const hostHint = connectionString.replace(/:[^:@/]+@/, ":****@");
  process.stdout.write(`Trying ${hostHint} ... `);
  const psql = spawnSync(
    "psql",
    [connectionString, "-v", "ON_ERROR_STOP=1", "-c", sql],
    { encoding: "utf8", env: process.env }
  );

  if (psql.status === 0) {
    console.log("ok");
    console.log("Schema applied successfully.");
    if (psql.stdout.trim()) console.log(psql.stdout.trim());
    process.exit(0);
  }

  lastError = (psql.stderr || psql.stdout || "psql failed").trim();
  console.log("failed");
}

console.error(lastError);
console.error(
  "\nCould not connect from this machine.\n" +
    "Open Supabase Dashboard → SQL Editor → New query, paste the contents of\n" +
    "  supabase/migrations/001_initial_schema.sql\n" +
    "and click Run. Then retry signing in."
);
process.exit(1);
