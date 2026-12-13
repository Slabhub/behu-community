// Reading and writing drawings. Pure: a file that cannot be understood is never written back.
import LZString from "lz-string";

export const EMPTY = JSON.stringify({ type: "excalidraw", version: 2, source: "behu", elements: [], appState: { viewBackgroundColor: "#ffffff" }, files: {} }, null, 2) + "\n";

/** `{ data, readOnly }`, or throws. Obsidian's `.excalidraw.md` opens read-only: rewriting its text index could lose work. */
export function parseDrawing(path, text) {
  const obsidian = /\.md$/i.test(path);
  let json = text;
  if (obsidian) {
    const m = /```(compressed-json|json)\n([\s\S]*?)\n```/.exec(text);
    if (!m) throw new Error("no drawing block");
    json = m[1] === "json" ? m[2] : LZString.decompressFromBase64(m[2].replace(/\s+/g, ""));
  }
  if (!json || !json.trim()) return { data: JSON.parse(EMPTY), readOnly: obsidian };
  const data = JSON.parse(json);
  if (!data || !Array.isArray(data.elements)) throw new Error("not a drawing");
  return { data, readOnly: obsidian };
}

/** The picture notes show for `path`. */
export const snapshotPath = (path) => path.replace(/\.md$/i, "") + ".svg";
