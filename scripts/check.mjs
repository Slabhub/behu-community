// Checks index.json: shape, allowed files and hosts, and that every file downloads and matches its sha256. Run: node scripts/check.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const HOSTS = ["raw.githubusercontent.com", "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];
const DOCS = (p) => p === "README.md" || /^(preview[A-Za-z0-9_-]*|images\/[A-Za-z0-9_-]+)\.(png|jpe?g|gif|webp)$/i.test(p);
const ALLOWED = { theme: (p) => DOCS(p) || ["theme.json", "manifest.json", "theme.css"].includes(p), plugin: (p) => DOCS(p) || ["plugin.json", "main.js", "styles.css"].includes(p) || /^lang\/[A-Za-z-]{2,8}\.json$/.test(p) };
const NEED = { theme: ["theme.css", "manifest.json"], plugin: ["plugin.json", "main.js"] };
const needs = (kind, files) => (kind === "theme" && files.some((f) => f.path === "theme.json") ? ["theme.json"] : NEED[kind]);
// the directory rules of kit/LIMITS.md that a machine can check
export function codeProblems(code) {
  const out = [];
  for (const [re, why] of [[/__TAURI/, "reaches into Tauri internals"], [/\beval\s*\(|new\s+Function\s*\(/, "builds code at run time"], [/(?<!net\.)\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, "uses the network outside ctx.net.fetch"], [/\bimport\s*\(|^\s*import\s/m, "imports other code"]]) if (re.test(code)) out.push(why);
  if (code.length > 1024 * 1024) out.push("is larger than 1 MB");
  if (code.split("\n").some((l) => l.length > 1000)) out.push("looks minified (a line over 1000 characters)");
  return out;
}
const errors = [];
const index = JSON.parse(readFileSync(new URL("../index.json", import.meta.url), "utf8"));
if (index.version !== 1) errors.push("version must be 1");

for (const [kind, list] of [["theme", index.themes ?? []], ["plugin", index.plugins ?? []]]) {
  const seen = new Set();
  for (const e of list) {
    const at = `${kind} ${e.id}`;
    for (const k of ["id", "name", "author", "version"]) if (!e[k]) errors.push(`${at}: missing ${k}`);
    if (seen.has(e.id)) errors.push(`${at}: duplicate id`);
    seen.add(e.id);
    if (kind === "plugin" && (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e.id ?? "") || e.id.startsWith("behu."))) errors.push(`${at}: id must be <author>.<name>, not behu.*`);
    const files = e.files ?? [];
    if (!files.some((f) => f.path === "README.md")) errors.push(`${at}: needs a README.md`);
    if (!files.some((f) => /^preview/.test(f.path))) errors.push(`${at}: needs a preview picture (preview.png, .jpg, .gif or .webp)`);
    for (const n of needs(kind, files)) if (!files.some((f) => f.path === n)) errors.push(`${at}: needs ${n}`);
    for (const f of files) {
      if (!ALLOWED[kind](f.path)) { errors.push(`${at}: file not allowed: ${f.path}`); continue; }
      let u;
      try { u = new URL(f.url); } catch { errors.push(`${at}: bad url for ${f.path}`); continue; }
      if (u.protocol !== "https:" || !HOSTS.includes(u.hostname)) { errors.push(`${at}: host not allowed: ${f.url}`); continue; }
      const res = await fetch(u);
      if (!res.ok) { errors.push(`${at}: ${f.path}: HTTP ${res.status}`); continue; }
      const body = Buffer.from(await res.arrayBuffer());
      const sum = createHash("sha256").update(body).digest("hex");
      if (sum !== String(f.sha256).toLowerCase()) errors.push(`${at}: ${f.path}: sha256 is ${sum}`);
      if (f.path === "main.js") for (const why of codeProblems(body.toString("utf8"))) errors.push(`${at}: main.js ${why}`);
      if (f.path === "theme.css" && /@import|url\(\s*["']?\s*(https?:)?\/\//i.test(body.toString("utf8"))) errors.push(`${at}: theme.css loads from the network`);
      if (kind === "plugin" && f.path === "plugin.json") {
        const m = JSON.parse(body.toString("utf8"));
        if (m.id !== e.id || m.version !== e.version) errors.push(`${at}: plugin.json id/version differ from the entry`);
        const extra = (m.permissions ?? []).filter((p) => !(e.permissions ?? []).includes(p));
        if (extra.length) errors.push(`${at}: permissions missing from the entry: ${extra.join(", ")}`);
      }
    }
  }
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`ok: ${index.themes?.length ?? 0} themes, ${index.plugins?.length ?? 0} plugins`);
