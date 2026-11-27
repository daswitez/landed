// Removes the old Unsplash placeholder photos from the "property-photos" bucket.
// They are no longer linked from any listing (see supabase/seed_listings.sql).
// Run from /web:  node scripts/remove-unsplash-photos.mjs
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(path.join("supabase", "photos", "manifest.json"), "utf8"));
const paths = Object.values(manifest.properties)
  .flat()
  .filter((p) => p.credit.license === "Unsplash License")
  .map((p) => p.path);

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.storage.from("property-photos").remove(paths);
if (error) {
  console.error("✗", error.message);
  process.exit(1);
}
console.log(`${data.length}/${paths.length} old Unsplash photos removed from property-photos`);
