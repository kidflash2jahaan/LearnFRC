#!/usr/bin/env node
/**
 * Copies LearnFRC's public catalog into your LOCAL Supabase, so `npm run dev`
 * has real guides, lessons, articles and achievements to show.
 *
 * Run: npm run db:seed        (or: node scripts/dev/seed-catalog.mjs)
 *      npm run db:seed -- --dry-run   (read and count, write nothing)
 *
 * What it copies: departments, modules, lessons, articles and achievements,
 * column by column from the lists below. That's the same content anyone can
 * read on learnfrc.com. It reads them from the live project's public REST API
 * with the public publishable key (the same key the iPhone app ships with), so
 * it can only see what the site already shows to a signed-out visitor.
 *
 * What it never copies: accounts, profiles, progress, bookmarks, suggestions,
 * classes, analytics, or anything else about a person. There is no code path
 * here that reads those tables.
 *
 * Where it writes: the Supabase in your .env.local (NEXT_PUBLIC_SUPABASE_URL
 * and SUPABASE_SERVICE_ROLE_KEY), and it refuses to run unless that URL is on
 * your own machine (localhost, 127.0.0.1 or [::1]).
 *
 * Re-running is safe: rows are upserted by id. For a clean slate, run
 * `npx supabase db reset` first, then this again.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The live project and its public key. Both are public by design: they ship
// in every page of learnfrc.com and in the iPhone app.
export const SOURCE_URL = "https://pkhksadvllasuhonurcv.supabase.co";
export const SOURCE_KEY = "sb_publishable_iky8O2PSda9Zo0Hk9w06EA_xgPX7WLn";

// Copy order follows the foreign keys: modules need departments, lessons need
// modules. Only these columns are read, so a column added later (or one that
// names a person) never comes along by accident.
export const CATALOG = [
  {
    table: "departments",
    columns: [
      "id", "slug", "name", "tagline", "description", "difficulty",
      "estimated_hours", "what_youll_learn", "prerequisites", "tools",
      "sources", "accent", "icon", "sort_order", "created_at",
    ],
  },
  {
    table: "modules",
    columns: [
      "id", "department_id", "slug", "title", "overview", "sort_order",
      "created_at", "is_prerequisite",
    ],
  },
  {
    table: "lessons",
    columns: [
      "id", "module_id", "slug", "title", "summary", "content",
      "key_takeaways", "resources", "estimated_minutes", "sort_order",
      "created_at", "quiz", "youtube_id",
    ],
  },
  {
    table: "articles",
    columns: [
      "id", "slug", "title", "description", "keywords", "date", "read_mins",
      "content", "sort_order", "created_at",
    ],
  },
  {
    table: "achievements",
    columns: ["id", "slug", "name", "description", "icon", "criteria", "sort_order"],
  },
];

const PAGE = 500; // rows per read
const BATCH = 100; // rows per write (lesson text is long)

/** True when a URL points at this machine. */
export function isLocalUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** Request headers for a key: JWT keys also go in Authorization. */
export function headersFor(key) {
  const h = { apikey: key };
  if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
  return h;
}

/** Reads KEY=value lines from a .env file, without touching process.env. */
export function readEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

/** Every row of one catalog table from the live site, oldest id first. */
async function readAll({ table, columns }) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const url = `${SOURCE_URL}/rest/v1/${table}?select=${columns.join(",")}&order=id.asc`;
    const res = await fetch(url, {
      headers: { ...headersFor(SOURCE_KEY), Range: `${from}-${from + PAGE - 1}` },
    });
    if (!res.ok) throw new Error(`reading ${table}: ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** Upserts rows into the local table by id. */
async function writeAll(target, key, table, rows) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const res = await fetch(`${target}/rest/v1/${table}?on_conflict=id`, {
      method: "POST",
      // Never follow a redirect: the key in these headers stays on this machine.
      redirect: "error",
      headers: {
        ...headersFor(key),
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows.slice(i, i + BATCH)),
    });
    if (!res.ok) {
      const body = await res.text();
      const hint = /column|schema cache/i.test(body)
        ? "\nYour local database may be behind the migrations. Pull the latest main and run `npx supabase db reset`."
        : "";
      throw new Error(`writing ${table}: ${res.status} ${body}${hint}`);
    }
  }
}

/** Runs the copy. */
async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const env = { ...readEnvFile(path.join(root, ".env.local")), ...process.env };
  const target = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!dryRun) {
    if (!target || !key) {
      throw new Error(
        "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first (see .env.local.example and CONTRIBUTING.md)."
      );
    }
    if (!isLocalUrl(target)) {
      throw new Error(
        `Refusing to write to ${target}. This script only writes to a Supabase on your own machine (localhost, 127.0.0.1 or [::1]).`
      );
    }
  }

  console.log(`Reading the public catalog from ${SOURCE_URL}`);
  if (!dryRun) console.log(`Writing to your local Supabase at ${target}`);
  for (const spec of CATALOG) {
    const rows = await readAll(spec);
    if (!dryRun) await writeAll(target, key, spec.table, rows);
    console.log(`  ${spec.table.padEnd(13)} ${String(rows.length).padStart(4)} rows${dryRun ? " (dry run, not written)" : ""}`);
  }
  console.log("Done.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
