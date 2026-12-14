// A BeHu plugin is one ES module with activate(ctx). No imports: shared libraries come from ctx.lib (see PLUGINS.md).
// Everything registered through ctx is removed automatically when the plugin is switched off.
export function activate(ctx) {
  let count = 0;
  let badge = null;

  // Words: every visible text lives in lang/<code>.json (required). English is the fallback for languages you do not ship.
  // Registrations take { key } so they follow the app language; inside your own DOM call ctx.t() when you draw.
  const draw = () => { if (badge) badge.textContent = ctx.t("bar", { n: count }); };
  ctx.i18n.onLocaleChange(draw);

  // a status bar item
  ctx.ui.registerBarItem({
    id: "count",
    slot: "statusBar",
    view: {
      mount(el) {
        badge = el;
        el.className = "yourname-hello";
        draw();
        return () => { badge = null; };
      },
    },
  });

  // a command (palette + hotkey)
  ctx.commands.register({
    id: "hello",
    title: { key: "cmd.hello" },
    hotkey: "Mod+Alt+H",
    run: () => {
      count += 1;
      draw();
      ctx.ui.notice(ctx.settings.get("greeting"));
    },
  });

  // a "/" menu item that inserts text; {cursor} marks where the caret lands
  ctx.slash.register({
    id: "greet",
    title: { key: "slash.greet" },
    keywords: ["hello", "greeting"],
    insert: () => `${ctx.settings.get("greeting")} {cursor}`,
  });
}
