// Creates (or resets) the demo accounts and data. Run from /web:  pnpm seed:demo
// Same code as the nightly reset (/api/cron/reset-demo). Password = DEMO_PASSWORD in .env.local
// (generated and added automatically the first time).
import fs from "node:fs";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { seedDemo } from "../src/lib/server/demo-seed";

process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
let password = process.env.DEMO_PASSWORD;
if (!password) {
  password = `Demo-${crypto.randomBytes(9).toString("base64url")}`;
  fs.appendFileSync(".env.local", `\n# Demo accounts (scripts/seed-demo.ts)\nDEMO_PASSWORD=${password}\n`);
  console.log("✓ Added DEMO_PASSWORD to .env.local (restart the dev server so it picks it up)");
}
const db = createClient(url, key, { auth: { persistSession: false } });
const pass = password;
// CommonJS output (no top-level await): run inside an async function
async function main() {
  await seedDemo(db, pass, console.log);
  console.log("\nDone. Sign in at /es/sign-in → «Probar la demo».");
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
