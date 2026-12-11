// Örnek eklenti "Not Nabzı": BeHu eklentilerinin neler yapabildiğini bir arada gösterir.
// Komut, kısayol, ayar, durum çubuğu, "/" menüsü, ``` bloğu, satır içi öğe, seçim eylemi ve sahne kartı.
const tasksOf = (text) => {
  const all = text.match(/^\s*[-*+] \[[ xX]\]/gm) ?? [];
  return { all: all.length, done: all.filter((l) => /\[[xX]\]/.test(l)).length };
};
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text; // not içeriği HTML olarak değil, düz metin olarak yazılır
  return n;
};
const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0));

export function activate(ctx) {
  const color = () => ({ accent: "var(--interactive-accent)", green: "var(--text-success)", pink: "#d6679b" })[ctx.settings.get("color")] ?? "var(--interactive-accent)";
  const bar = (pct) => {
    const track = el("span", "nabiz-track");
    const fill = el("span", "nabiz-fill");
    fill.style.width = clamp(pct) + "%";
    fill.style.background = color();
    track.appendChild(fill);
    return track;
  };

  // 1) durum çubuğu: açık notun görev ilerlemesi
  let status = null;
  let last = "";
  const show = (doc) => {
    const t = tasksOf(doc.toString());
    last = t.all ? ctx.t("status", { done: t.done, all: t.all }) : "";
    if (status) status.textContent = last;
  };
  ctx.ui.registerBarItem({ id: "tasks", slot: "statusBar", view: { mount(node) { status = node; node.textContent = last; return () => { status = null; }; } } });
  const { ViewPlugin } = ctx.lib.cm.view;
  const ext = ctx.editor.registerExtension(() => ViewPlugin.define((view) => {
    show(view.state.doc);
    return { update(u) { if (u.docChanged || u.focusChanged) show(u.state.doc); } };
  }));
  ctx.settings.onChange("color", () => ext.refresh());

  // 2) komut + kısayol
  ctx.commands.register({
    id: "summary",
    title: ctx.t("cmd.summary"),
    hotkey: "Mod+Alt+N",
    run: () => {
      const text = ctx.workspace.activeEditor?.state.doc.toString() ?? "";
      const t = tasksOf(text);
      const words = (text.match(/\S+/g) ?? []).length;
      ctx.ui.notice(ctx.t("summary", { words, done: t.done, all: t.all }));
    },
  });

  // 3) ```nabiz bloğu: "Etiket: 40" satırlarından çubuk grafik
  ctx.editor.registerFence("nabiz", {
    render(source, node) {
      node.classList.add("nabiz-chart");
      for (const line of source.split("\n")) {
        const m = line.match(/^(.*?):\s*(\d+)\s*%?\s*$/);
        if (!m) continue;
        const row = el("div", "nabiz-row");
        row.append(el("span", "nabiz-label", m[1].trim()), bar(m[2]), el("span", "nabiz-num", clamp(m[2]) + "%"));
        node.appendChild(row);
      }
    },
  });

  // 4) metin içinde {{ilerleme:60}}
  ctx.editor.registerInlineWidget({
    match: /\{\{ilerleme:(\d{1,3})\}\}/g,
    toDOM(m) {
      const w = el("span", "nabiz-inline");
      w.append(bar(m[1]), el("span", "nabiz-num", clamp(m[1]) + "%"));
      return w;
    },
  });

  // 5) "/" menüsü
  ctx.slash.register({ id: "chart", title: () => ctx.t("slash.chart"), keywords: ["nabiz", "grafik", "chart"], block: true,
    insert: "```nabiz\n{cursor}Okuma: 70\nYazma: 40\nSpor: 20\n```" });
  ctx.slash.register({ id: "progress", title: () => ctx.t("slash.progress"), keywords: ["ilerleme", "progress"], insert: "{{ilerleme:{cursor}50}}" });

  // 6) seçim araç çubuğu: seçili satırları görev yap (yalnız siz basınca, geri alınabilir)
  ctx.editor.registerSelectionAction({
    id: "to-tasks",
    title: ctx.t("sel.tasks"),
    run({ view, from, to }) {
      const doc = view.state.doc;
      const changes = [];
      for (let n = doc.lineAt(from).number; n <= doc.lineAt(to).number; n++) {
        const line = doc.line(n);
        if (!line.text.trim() || /^\s*[-*+] \[[ xX]\]/.test(line.text)) continue;
        const indent = line.text.match(/^\s*(?:[-*+] )?/)[0];
        changes.push({ from: line.from, to: line.from + indent.length, insert: indent.replace(/[-*+] $/, "") + "- [ ] " });
      }
      if (changes.length) view.dispatch({ changes, userEvent: "input" });
    },
  });

  // 7) sahne kartı: açık notun başlıkları ve ona bağlanan notlar
  ctx.stage.registerCard({
    id: "pulse",
    title: ctx.t("card.title"),
    icon: "activity",
    when: (c) => (c.note && c.note.endsWith(".md") ? { score: 0.5, reason: ctx.t("card.why") } : null),
    render(node, c) {
      let alive = true;
      node.classList.add("nabiz-card");
      (async () => {
        const text = await ctx.vault.read(c.note);
        const links = await ctx.index.backlinks(c.note).catch(() => []);
        if (!alive) return;
        const t = tasksOf(text);
        if (t.all) node.append(el("div", "nabiz-head", ctx.t("status", { done: t.done, all: t.all })), bar((100 * t.done) / t.all));
        const heads = text.split("\n").filter((l) => /^#{1,3} /.test(l)).slice(0, 8);
        node.append(el("div", "nabiz-head", ctx.t("card.headings", { n: heads.length })));
        for (const h of heads) node.append(el("div", "nabiz-item", h.replace(/^#+ /, "")));
        node.append(el("div", "nabiz-head", ctx.t("card.backlinks", { n: links.length })));
        for (const l of links.slice(0, 5)) {
          const b = el("button", "nabiz-link", l.path.split("/").pop().replace(/\.md$/, ""));
          b.addEventListener("click", () => ctx.workspace.open(l.path));
          node.append(b);
        }
      })().catch((e) => ctx.log.warn(e));
      return () => { alive = false; node.textContent = ""; };
    },
  });
}
