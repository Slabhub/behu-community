// Prints the index.json entry of a plugin or theme folder: node scripts/entry.mjs <folder> <release base url ending in />
// The files must be uploaded to the release under the names shown in each url (lang/tr.json -> lang-tr.json).
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const [dir, base] = process.argv.slice(2);
if (!dir || !base?.startsWith("https://") || !base.endsWith("/")) { console.error("usage: node scripts/entry.mjs <folder> https://github.com/you/repo/releases/download/1.0.0/"); process.exit(1); }
const plugin = existsSync(join(dir, "plugin.json"));
const meta = JSON.parse(readFileSync(join(dir, plugin ? "plugin.json" : "theme.json"), "utf8"));
const names = (plugin ? ["plugin.json", "main.js", "styles.css"] : ["theme.json", "theme.css"]).filter((f) => existsSync(join(dir, f)));
const picture = /\.(png|jpe?g|gif|webp)$/i;
if (existsSync(join(dir, "README.md"))) names.push("README.md");
names.push(...readdirSync(dir).filter((f) => f.startsWith("preview") && picture.test(f)));
if (existsSync(join(dir, "images"))) names.push(...readdirSync(join(dir, "images")).filter((f) => picture.test(f)).map((f) => "images/" + f));
if (plugin && existsSync(join(dir, "lang"))) names.push(...readdirSync(join(dir, "lang")).filter((f) => f.endsWith(".json")).map((f) => "lang/" + f));
const files = names.map((path) => ({ path, url: base + (base.startsWith("https://raw.githubusercontent.com/") ? path : path.replace("/", "-")), sha256: createHash("sha256").update(readFileSync(join(dir, path))).digest("hex") }));
// name / description may be {"en":..,"tr":..}: the plain field stays a string (English), the map goes beside it. A plugin may also
// translate them in lang/<code>.json as "plugin.name" / "plugin.description".
const texts = (k) => {
  if (typeof meta[k] === "object" && meta[k]) return meta[k];
  const m = {};
  if (plugin && existsSync(join(dir, "lang"))) for (const f of readdirSync(join(dir, "lang")).filter((f) => f.endsWith(".json"))) {
    const v = JSON.parse(readFileSync(join(dir, "lang", f), "utf8"))["plugin." + k];
    if (v) m[f.slice(0, -5)] = v;
  }
  return Object.keys(m).length ? m : undefined;
};
const plain = (k) => (typeof meta[k] === "string" ? meta[k] : meta[k]?.en ?? Object.values(meta[k] ?? {})[0] ?? "");
// changelog.json {"<version>": {"en":..,"tr":..}}: only the current version's text goes into the entry; the file is not installed
const notes = existsSync(join(dir, "changelog.json")) ? JSON.parse(readFileSync(join(dir, "changelog.json"), "utf8"))[meta.version] : undefined;
console.log(JSON.stringify({ id: meta.id, name: plain("name"), nameI18n: texts("name"), author: meta.author, description: plain("description"), descriptionI18n: texts("description"), version: meta.version, ...(notes ? { notes } : {}), ...(plugin ? { permissions: meta.permissions ?? [] } : {}), files }, null, 2));
