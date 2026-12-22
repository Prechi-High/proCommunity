#!/usr/bin/env node
/**
 * Deploy Journey edge functions to project aqdptcuwpneuyzjavjak.
 * Requires SUPABASE_ACCESS_TOKEN (e.g. from .env.local) and Supabase CLI:
 *   npx supabase functions deploy <name> --project-ref aqdptcuwpneuyzjavjak --use-api
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const projectRef = "aqdptcuwpneuyzjavjak";

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvFile(resolve(root, ".env.local"));
loadEnvFile(resolve(root, ".env"));

if (!process.env.SUPABASE_ACCESS_TOKEN) {
  console.error("SUPABASE_ACCESS_TOKEN missing. Add it to .env.local or export it.");
  process.exit(1);
}

const functions = [
  "journey-create",
  "journey-update",
  "journey-end",
  "journey-load",
  "journey-routine-link",
  "journey-milestone",
  "circle-journey-join",
  "routine-create",
  "routine-session",
  "routine-circle-join",
];

for (const name of functions) {
  console.log(`Deploying ${name}...`);
  execSync(
    `npx --yes supabase functions deploy ${name} --project-ref ${projectRef} --use-api`,
    { cwd: root, stdio: "inherit", env: process.env },
  );
}

console.log("Done.");