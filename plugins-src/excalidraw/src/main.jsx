import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, serializeAsJSON, exportToSvg, getSceneVersion, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import { EMPTY, parseDrawing, snapshotPath, linkName, findFile } from "./file.js";
import { overlayFor, shortName } from "./overlay.js";

// Fonts and libraries are never fetched from the network (the app forbids it anyway): point the loader nowhere.
window.EXCALIDRAW_ASSET_PATH = "/excalidraw-none/";

const SAVE_MS = 700;

const FileMark = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>
);

export function activate(ctx) {
  // every word comes from lang/<code>.json; the app falls back to English
  const t = (key, args) => ctx.i18n.t(key, args);

  async function snapshot(path, elements, appState, files) {
    const svg = await exportToSvg({
      elements: elements.filter((e) => !e.isDeleted),
      appState: { exportBackground: true, viewBackgroundColor: appState.viewBackgroundColor || "#ffffff", exportWithDarkMode: false },
      files, exportPadding: 16, skipInliningFonts: true,
    });
    await ctx.vault.write(snapshotPath(path), svg.outerHTML);
  }

  const files = async () => (await ctx.vault.list("", { recursive: true })).filter((f) => !f.isDir && !f.path.startsWith(".")).map((f) => f.path);

  /** `[[Note]]` on a shape opens that file beside the drawing; web addresses keep Excalidraw's own behaviour. */
  async function openLink(link) {
    const path = findFile(await files(), linkName(link));
    if (path) await ctx.workspace.open(path, { split: "right" });
    else ctx.ui.notice(t("notFound", { name: linkName(link) }));
  }

  const bump = (e, link) => ({ ...e, link, version: e.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31) });

  /** Pick a file: it is tied to the selected shapes, or put on the board as a linked title. */
  async function linkFile(api, self) {
    const all = await files();
    // the drawing itself and the pictures of drawings are not worth offering
    const offered = all.filter((p) => p !== self && p !== snapshotPath(self));
    const path = await ctx.ui.choose(offered.map((p) => ({ label: shortName(p), value: p, hint: p })), { placeholder: t("link.pick") });
    if (!path) return;
    const name = shortName(path), file = path.split("/").pop();
    // two files with one name: keep the folder in the link
    const target = all.filter((p) => p.split("/").pop() === file).length > 1 ? path.replace(/\.md$/i, "") : file.replace(/\.md$/i, "");
    const state = api.getAppState(), elements = api.getSceneElements();
    const chosen = new Set(Object.keys(state.selectedElementIds || {}));
    const next = chosen.size
      ? elements.map((e) => (chosen.has(e.id) ? bump(e, `[[${target}]]`) : e))
      : [...elements, ...convertToExcalidrawElements([{ type: "text", text: name, link: `[[${target}]]`, x: state.width / 2 / state.zoom.value - state.scrollX - 40, y: state.height / 2 / state.zoom.value - state.scrollY - 12 }])];
    api.updateScene({ elements: next });
  }
  const unlink = (api, id) => api.updateScene({ elements: api.getSceneElements().map((e) => (e.id === id ? bump(e, null) : e)) });

  /** The link button above the selection and the file name under every linked shape. */
  function Overlay({ store, api, path }) {
    const [view, set] = React.useState(store.current);
    React.useEffect(() => { store.set = set; set(store.current); return () => { store.set = null; }; }, [store]);
    if (!view) return null;
    return (
      <div className="behu-ex-over">
        {view.button && (
          <button type="button" className="behu-ex-link behu-ex-float" style={{ left: view.button.x, top: view.button.y }} onClick={() => api() && void linkFile(api(), path)}>
            <FileMark />{t(view.button.linked ? "link.change" : "link.add")}
          </button>
        )}
        {view.chips.map((c) => (
          <div key={c.id} className={"behu-ex-chip" + (c.selected ? " is-selected" : "")} style={{ left: c.x, top: c.y }}>
            <button type="button" title={linkName(c.link)} onClick={() => void openLink(c.link)}><FileMark />{c.name}</button>
            {c.selected && <button type="button" aria-label={t("link.remove")} title={t("link.remove")} onClick={() => api() && unlink(api(), c.id)}>×</button>}
          </div>
        ))}
      </div>
    );
  }

  function mount(el, host) {
    const path = host.path;
    const box = el.appendChild(document.createElement("div"));
    box.style.cssText = "flex:1;min-height:0;height:100%;width:100%;position:relative;display:flex;flex-direction:column";
    let root = null, draw = null, api = null, timer = 0, pending = null, written = "", version = -1, gone = false;
    const overlay = { current: null, set: null, key: "" };
    const place = (elements, appState) => {
      const next = overlayFor(elements, appState);
      const key = JSON.stringify(next);
      if (key === overlay.key) return;
      overlay.key = key;
      overlay.current = next;
      box.classList.toggle("behu-ex-nopopup", next.hidePopup);
      overlay.set?.(next);
    };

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
      } catch (e) { ctx.ui.notice(t("saveFailed", { e: e.message })); }
    };

    const open = async () => {
      let parsed;
      try {
        written = await ctx.vault.read(path);
        parsed = parseDrawing(path, written);
      } catch (e) {
        box.textContent = t("readFailed", { e: e.message });
        return;
      }
      if (gone) return;
      version = getSceneVersion(parsed.data.elements);
      const dark = document.documentElement.dataset.mode === "dark";
      root = createRoot(box);
      draw = () => root.render(
        <>
          {parsed.readOnly && (
            <div style={{ padding: "6px 12px", fontSize: 12, display: "flex", gap: 10, alignItems: "center" }}>
              {t("readOnly")}
              <button onClick={async () => {
                const copy = path.replace(/(\.excalidraw)?\.md$/i, "") + t("copy.suffix") + ".excalidraw";
                if (!(await ctx.vault.exists(copy))) await ctx.vault.write(copy, JSON.stringify({ ...parsed.data, source: "behu" }, null, 2));
                await ctx.workspace.open(copy);
              }}>{t("copy.edit")}</button>
            </div>
          )}
          <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
            <Excalidraw
              excalidrawAPI={(a) => (api = a)}
              initialData={{ elements: parsed.data.elements, appState: { ...parsed.data.appState, collaborators: new Map() }, files: parsed.data.files, scrollToContent: true }}
              langCode={ctx.i18n.locale.startsWith("tr") ? "tr-TR" : "en"}
              theme={dark ? "dark" : "light"}
              viewModeEnabled={parsed.readOnly || undefined}
              UIOptions={{ canvasActions: { loadScene: false, export: false, saveToActiveFile: false } }}
              onLinkOpen={(element, event) => {
                if (!linkName(element.link)) return;
                event.preventDefault();
                void openLink(element.link);
              }}
              renderTopRightUI={() => (parsed.readOnly ? null : (
                <button type="button" className="behu-ex-link" onClick={() => api && void linkFile(api, path)}><FileMark />{t("link.add")}</button>
              ))}
              onChange={(elements, appState, files) => {
                if (parsed.readOnly) return;
                place(elements, appState);
                const v = getSceneVersion(elements);
                if (v === version) return;
                version = v;
                pending = [elements, appState, files];
                clearTimeout(timer);
                timer = setTimeout(save, SAVE_MS);
              }}
            />
            <Overlay key={ctx.i18n.locale} store={overlay} api={() => api} path={path} />
          </div>
        </>,
      );
      draw();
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

    const relang = ctx.i18n.onLocaleChange(() => { if (!gone) draw?.(); });

    return () => {
      gone = true;
      relang.dispose();
      watch.dispose?.();
      void save();
      root?.unmount();
      box.remove();
    };
  }

  ctx.workspace.registerFileType({ exts: ["excalidraw", "excalidraw.md"], kind: "other", emptyDoc: EMPTY, view: { mount } });

  /** A new empty drawing (and its empty picture) in `folder`; returns its path. */
  async function create(folder) {
    const base = t("file.base");
    const at = (n) => (folder ? folder + "/" : "") + (n > 1 ? `${base} ${n}` : base) + ".excalidraw";
    let n = 1;
    while (await ctx.vault.exists(at(n))) n++;
    const path = at(n);
    await ctx.vault.write(path, EMPTY);
    await snapshot(path, [], {}, {});
    return path;
  }
  const folderOfActive = () => ctx.workspace.activeFile?.path.split("/").slice(0, -1).join("/") ?? "";

  ctx.ui.registerNewType({ id: "drawing", title: { key: "new.title" }, icon: "pencil", order: 45, create: ({ folder }) => create(folder ?? folderOfActive()) });
  ctx.commands.register({ id: "new", title: { key: "cmd.new" }, run: async () => { await ctx.workspace.open(await create(folderOfActive())); } });
  ctx.slash.register({
    id: "drawing", title: { key: "slash.insert" }, hint: "Excalidraw", icon: "pencil", block: true, keywords: ["excalidraw", "çizim", "draw", "sketch"],
    run: async (view) => {
      const path = await create(folderOfActive());
      const at = view.state.selection.main.head;
      const text = `![[${path}]]`;
      view.dispatch({ changes: { from: at, insert: text }, selection: { anchor: at + text.length } });
      await ctx.workspace.open(path, { split: "right" });
    },
  });
}
