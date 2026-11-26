// MapLibre v6 loads its worker as a separate module; Turbopack doesn't bundle it,
// so we serve the published file from /public. Runs on postinstall to stay in sync.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/maplibre", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
console.log("Copied maplibre-gl-worker.mjs to public/maplibre/");
