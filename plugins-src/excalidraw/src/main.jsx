import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, serializeAsJSON, exportToSvg, getSceneVersion } from "@excalidraw/excalidraw";
import { EMPTY, parseDrawing, snapshotPath } from "./file.js";

// Fonts and libraries are never fetched from the network (the app forbids it anyway): point the loader nowhere.
window.EXCALIDRAW_ASSET_PATH = "/excalidraw-none/";

const SAVE_MS = 700;

export function activate(ctx) {
  const tr = () => ctx.i18n.locale.startsWith("tr");

  async function snapshot(path, elements, appState, files) {
    const svg = await exportToSvg({
      elements: elements.filter((e) => !e.isDeleted),
      appState: { exportBackground: true, viewBackgroundColor: appState.viewBackgroundColor || "#ffffff", exportWithDarkMode: false },
      files, exportPadding: 16, skipInliningFonts: true,
    });
    await ctx.vault.write(snapshotPath(path), svg.outerHTML);
  }

  function mount(el, host) {
    const path = host.path;
    const box = el.appendChild(document.createElement("div"));
    box.style.cssText = "flex:1;min-height:0;height:100%;width:100%;position:relative;display:flex;flex-direction:column";
    let root = null, api = null, timer = 0, pending = null, written = "", version = -1, gone = false;

    const save = async () => {
      clearTimeout(timer);
      const job = pending;
      pending = null;
      if (!job) return;
      const [elements, appState, files] = job;
      try {
        written = serializeAsJSON(elements, appState, files, "local");
        await ctx.vault.write(path, written);
        await snapshot(path, elements, appState, files);
      } catch (e) { ctx.ui.notice((tr() ? "Çizim kaydedilemedi: " : "The drawing could not be saved: ") + e.message); }
    };

    const open = async () => {
      let parsed;
      try {
        written = await ctx.vault.read(path);
        parsed = parseDrawing(path, written);
      } catch (e) {
        box.textContent = (tr() ? "Bu çizim okunamadı; dosyaya dokunulmadı. " : "This drawing could not be read; the file was not touched. ") + e.message;
        return;
      }
      if (gone) return;
      version = getSceneVersion(parsed.data.elements);
      const dark = document.documentElement.dataset.mode === "dark";
      root = createRoot(box);
      root.render(
        <>
          {parsed.readOnly && (
            <div style={{ padding: "6px 12px", fontSize: 12, display: "flex", gap: 10, alignItems: "center" }}>
              {tr() ? "Obsidian çizimi: salt okunur." : "Obsidian drawing: read-only."}
              <button onClick={async () => {
                const copy = path.replace(/(\.excalidraw)?\.md$/i, "") + (tr() ? " (BeHu)" : " (copy)") + ".excalidraw";
                if (!(await ctx.vault.exists(copy))) await ctx.vault.write(copy, JSON.stringify({ ...parsed.data, source: "behu" }, null, 2));
                await ctx.workspace.open(copy);
              }}>{tr() ? "Kopyasını düzenle" : "Edit a copy"}</button>
            </div>
          )}
          <div style={{ flex: 1, minHeight: 0 }}>
            <Excalidraw
              excalidrawAPI={(a) => (api = a)}
              initialData={{ elements: parsed.data.elements, appState: { ...parsed.data.appState, collaborators: new Map() }, files: parsed.data.files, scrollToContent: true }}
              langCode={tr() ? "tr-TR" : "en"}
              theme={dark ? "dark" : "light"}
              viewModeEnabled={parsed.readOnly || undefined}
              UIOptions={{ canvasActions: { loadScene: false, export: false, saveToActiveFile: false } }}
              onChange={(elements, appState, files) => {
                if (parsed.readOnly) return;
                const v = getSceneVersion(elements);
                if (v === version) return;
                version = v;
                pending = [elements, appState, files];
                clearTimeout(timer);
                timer = setTimeout(save, SAVE_MS);
              }}
            />
          </div>
        </>,
      );
      if (!parsed.readOnly && !(await ctx.vault.exists(snapshotPath(path)))) void snapshot(path, parsed.data.elements, parsed.data.appState || {}, parsed.data.files || {});
    };
    void open();

    // changed on disk by someone else while nothing of ours is waiting: show the new drawing
    const watch = ctx.vault.onChange(async (paths) => {
      if (!api || pending || !paths.includes(path)) return;
      try {
        const text = await ctx.vault.read(path);
        if (text === written) return;
        written = text;
        const { data } = parseDrawing(path, text);
        version = getSceneVersion(data.elements);
        api.updateScene({ elements: data.elements });
      } catch { /* half written: the next change brings it */ }
    });

    return () => {
      gone = true;
      watch.dispose?.();
      void save();
      root?.unmount();
      box.remove();
    };
  }

  ctx.workspace.registerFileType({ exts: ["excalidraw", "excalidraw.md"], kind: "other", emptyDoc: EMPTY, view: { mount } });

  /** A new empty drawing (and its empty picture) in `folder`; returns its path. */
  async function create(folder) {
    const base = tr() ? "Çizim" : "Drawing";
    const at = (n) => (folder ? folder + "/" : "") + (n > 1 ? `${base} ${n}` : base) + ".excalidraw";
    let n = 1;
    while (await ctx.vault.exists(at(n))) n++;
    const path = at(n);
    await ctx.vault.write(path, EMPTY);
    await snapshot(path, [], {}, {});
    return path;
  }
  const folderOfActive = () => ctx.workspace.activeFile?.path.split("/").slice(0, -1).join("/") ?? "";

  ctx.ui.registerNewType({ id: "drawing", title: tr() ? "Yeni çizim" : "New drawing", icon: "pencil", order: 45, create: ({ folder }) => create(folder ?? folderOfActive()) });
  ctx.commands.register({ id: "new", title: tr() ? "Yeni Excalidraw çizimi" : "New Excalidraw drawing", run: async () => { await ctx.workspace.open(await create(folderOfActive())); } });
  ctx.slash.register({
    id: "drawing", title: tr() ? "Çizim ekle" : "Insert drawing", hint: "Excalidraw", icon: "pencil", block: true, keywords: ["excalidraw", "çizim", "draw", "sketch"],
    run: async (view) => {
      const path = await create(folderOfActive());
      const at = view.state.selection.main.head;
      const text = `![[${path}]]`;
      view.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
      await ctx.workspace.open(path, { split: "right" });
    },
  });
}
