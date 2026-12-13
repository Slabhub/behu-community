// node build.mjs: bundles React + Excalidraw into one main.js (no network at run time).
import * as esbuild from "esbuild";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const out = "../../examples/slabhub.excalidraw";
const common = { bundle: true, minify: true, format: "esm", target: "safari16", legalComments: "none", define: { "process.env.NODE_ENV": '"production"', "import.meta.env.DEV": "false", "import.meta.env.PROD": "true" } };
/** Heavy parts BeHu does not offer (Mermaid import, other interface languages) are left out. */
const slim = {
  name: "slim",
  setup(b) {
    b.onResolve({ filter: /mermaid-to-excalidraw/ }, () => ({ path: "none", namespace: "stub" }));
    b.onResolve({ filter: /\/locales\// }, (a) => (/\/(tr-TR|en|percentages)[^/]*$/.test(a.path) ? undefined : { path: "none", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "export default {}; export const parseMermaidToExcalidraw = () => { throw new Error('not available'); };", loader: "js" }));
  },
};
await esbuild.build({ ...common, entryPoints: ["src/main.jsx"], outfile: `${out}/main.js`, plugins: [slim], jsx: "automatic", loader: { ".woff2": "empty" } });

await esbuild.build({ entryPoints: ["node_modules/@excalidraw/excalidraw/dist/prod/index.css"], bundle: true, minify: true, outfile: `${out}/styles.css`, loader: { ".woff2": "dataurl", ".woff": "dataurl", ".ttf": "dataurl" }, legalComments: "none" });
// the hand-drawn font, carried inside the stylesheet
const dir = "node_modules/@excalidraw/excalidraw/dist/prod/fonts/Excalifont";
const faces = readdirSync(dir).map((f) => `@font-face{font-family:Excalifont;src:url(data:font/woff2;base64,${readFileSync(`${dir}/${f}`).toString("base64")}) format("woff2")}`);
writeFileSync(`${out}/styles.css`, readFileSync(`${out}/styles.css`, "utf8") + faces.join(""));
