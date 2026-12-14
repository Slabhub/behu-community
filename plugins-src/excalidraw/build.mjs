// node build.mjs: bundles React + Excalidraw into one main.js (no network at run time).
import * as esbuild from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const out = "../../examples/slabhub.excalidraw";
const common = { bundle: true, minify: true, format: "esm", target: "safari16", legalComments: "none", define: { "process.env.NODE_ENV": '"production"', "import.meta.env.DEV": "false", "import.meta.env.PROD": "true" } };
/** Heavy parts BeHu does not offer (Mermaid import, other interface languages) are left out. */
const slim = {
  name: "slim",
  setup(b) {
    // the 12 MB Chinese font stays out
    b.onLoad({ filter: /Xiaolai.*\.woff2$/ }, () => ({ contents: "", loader: "text" }));
    b.onResolve({ filter: /mermaid-to-excalidraw/ }, () => ({ path: "none", namespace: "stub" }));
    b.onResolve({ filter: /\/locales\// }, (a) => (/\/(tr-TR|en|percentages)[^/]*$/.test(a.path) ? undefined : { path: "none", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export default {}; export const parseMermaidToExcalidraw = () => { throw new Error('not available'); };", loader: "js" }));
  },
};
await esbuild.build({ ...common, entryPoints: ["src/main.jsx"], outfile: `${out}/main.js`, plugins: [slim], jsx: "automatic", loader: { ".woff2": "dataurl" } });

await esbuild.build({ entryPoints: ["node_modules/@excalidraw/excalidraw/dist/prod/index.css"], bundle: true, minify: true, outfile: `${out}/styles.css`, loader: { ".woff2": "dataurl", ".woff": "dataurl", ".ttf": "dataurl" }, legalComments: "none" });
writeFileSync(`${out}/styles.css`, readFileSync(`${out}/styles.css`, "utf8") + ".behu-ex-link{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:9px;background:var(--color-primary,#6965db);color:var(--color-surface-lowest,#fff);padding:0 14px;height:36px;white-space:nowrap;cursor:pointer;font-size:13px;font-weight:600}.behu-ex-over{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3}.behu-ex-over .behu-ex-float{position:absolute;transform:translateX(-50%);pointer-events:auto;height:32px;box-shadow:0 3px 12px rgb(0 0 0/.25)}.behu-ex-chip{position:absolute;transform:translateX(-50%);display:flex;align-items:center;max-width:220px;border:1px solid var(--color-primary,#6965db);border-radius:999px;background:var(--island-bg-color,#fff);color:var(--color-primary,#6965db);pointer-events:auto}.behu-ex-chip.is-selected{border-width:2px}.behu-ex-chip button{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;box-shadow:none;color:inherit;font:600 12px var(--ui-font,sans-serif);padding:3px 10px;height:auto;cursor:pointer;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.behu-ex-chip button+button{flex:none;padding:3px 8px 3px 4px}.behu-ex-nopopup .excalidraw-hyperlinkContainer{display:none!important}");
