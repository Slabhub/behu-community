# Eklentiyi ya da temayı yapay zekâya yaptırmak

Bir yapay zekâ yardımcısına şu üçünü birlikte verin: **aşağıdaki istem**, `api.d.ts` (tema için `theme-template/theme.json`) ve şablon klasörü. Sonunda isteğinizi bir iki cümleyle yazın.

## Eklenti istemi

```text
Write a plugin for BeHu, a local-first Markdown notes app. Use the attached api.d.ts as the only API; do not invent functions.
Rules:
- Output exactly these files: plugin.json, main.js, README.md, optional styles.css, lang/en.json, lang/tr.json. (Add a preview picture of the result yourself.)
- main.js is a single plain-JavaScript ES module exporting activate(ctx). No import statements, no bundled libraries; CodeMirror comes from ctx.lib.cm.
- id is "<author>.<name>" in lower case and equals the folder name.
- Declare only the permissions you use, from: vault:read, vault:write, index:read, notify, shell:open, clipboard, net:<exact.host.name>.
- Network only through ctx.net.fetch(httpsUrl, {method, headers, body}); GET or POST, no redirects, needs the net:<host> permission.
- NOT available yet, do not call: webview.create, global shortcuts, tray items, binary file access, index.links/tags/props/blocks/sql/query, ctx.backend.
- No window fetch/XMLHttpRequest/WebSocket, no eval or new Function, never touch window.__TAURI*, never write under .behu/ or .obsidian/ (use ctx.storage).
- Never change or delete the person's notes without an explicit action by them; confirm destructive steps with ctx.ui.confirm.
- All visible text goes through ctx.t with keys in lang/*.json. Style with theme variables (--text-normal, --text-muted, --background-secondary, --interactive-accent).
- Keep it small and readable (a person reviews it). Explain in a few lines how to try it.

What I want: <describe the plugin here>
```

## Tema istemi

```text
Make a BeHu theme. Output theme.json in exactly the shape of the attached template (id, name {en,tr}, version, author, license, modes, tokens.light, tokens.dark) and optionally theme.css.
Token values are single CSS values (no ; { }). Keep text/bg contrast at least 4.5:1 in both modes. theme.css: no @import, no remote url().

The mood I want: <describe it here>
```

## Çıkanı denemeden önce

Yapay zekâ olmayan bir fonksiyonu uydurabilir. Eklentiyi önce **boş bir deneme kasasında** açın, kodu bir kez okuyun, istediği izinlerin işiyle uyuştuğuna bakın. Hata olursa Ayarlar → Eklentiler'deki hata metnini yapay zekâya aynen verin.
