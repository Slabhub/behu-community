# Eklenti yazmak

## Beş dakikada

1. `plugin-template/` klasörünü kopyalayın; klasör adını ve `plugin.json` içindeki `id`'yi `<adınız>.<eklenti>` yapın (küçük harf, ikisi aynı olmalı).
2. Klasörü kasanızda `.behu/plugins/<id>/` içine koyun.
3. BeHu → Ayarlar → Eklentiler: "Kısıtlı kip"i kapatın, "Yeniden tara"ya basın, eklentiyi açın ve izinleri onaylayın.
4. Kodu değiştirdikçe eklentiyi kapatıp açın. `main.js` değişince BeHu yeniden onay ister.

## Dosyalar

```
<id>/plugin.json     kimlik, sürüm, izinler (zorunlu)
<id>/main.js         tek ES modülü: export function activate(ctx) (zorunlu)
<id>/styles.css      isteğe bağlı
<id>/lang/en.json    zorunlu (yedek dil); diğerleri lang/<dil>.json, plugin.json'da "locales"
<id>/data.json       ctx.storage burada saklar (paketlemeyin)
```

`main.js` içinde `import` kullanılamaz. CodeMirror gibi ortak kütüphaneler `ctx.lib.cm.{state,view,language,autocomplete}` ve `ctx.lib.lezer.common` ile gelir; kendi kopyanızı gömmeyin. TypeScript ya da paketleyici kullanırsanız çıktı tek bir `main.js` olmalı.

## Diller (zorunlu)

Eklentinizde görünen her söz `lang/<dil>.json` içinde durur; koda yazılmaz. `lang/en.json` zorunludur: uygulamanın dili sizde yoksa İngilizce gösterilir. `plugin.json` içine `"locales": ["en", "tr"]` yazın.

- Kayıtlara metin değil anahtar verin: `title: { key: "cmd.hello" }` (komut, `/` menüsü, "Yeni" menüsü, sağ tık menüsü, görünüm, ayar). Dil değişince kendiliğinden yenilenir. `title: ctx.t(…)` yazmayın: kayıt anındaki dilde donar.
- Kendi DOM'unuzda (ve React bileşenlerinde) çizerken `ctx.t("anahtar", { n })` çağırın; `ctx.i18n.onLocaleChange` ile yeniden çizin.
- Yeni dosya adlarını oluşturma anında `ctx.t("file.base")` ile üretin.
- Eklenti listesindeki ad ve açıklama için `plugin.name` / `plugin.description` anahtarlarını ekleyin. `plugin.json` içindeki `description` düz metin ya da `{"en":…,"tr":…}` olabilir (ikincisi eski BeHu sürümlerinde okunmaz).

## README ve önizleme

Pakete bir `README.md` ve en az bir `preview.png` (`.jpg`, `.gif`, `.webp` de olur) koyun; BeHu eklenti listesinde, tema seçicide ve dizinde "Önizleme" ile gösterir. README içindeki resimler `images/` klasöründe durur ya da `https` adresidir. GIF desteklenir. Her dosya en çok 10 MB.

## Bugün yapabildikleriniz

| Alan | API |
|---|---|
| Komut ve kısayol | `ctx.commands.register` |
| Durum çubuğu, sekme, başlık düğmesi | `ctx.ui.registerBarItem` |
| Kenar çubuğu, sahne kartı, kendi görünümü, dosya türü | `ctx.ui.registerSidebar`, `ctx.stage.registerCard`, `ctx.workspace.registerView` / `registerFileType` |
| Editör | `ctx.editor.registerExtension` (CodeMirror 6), `registerFence` (```` ```dil ```` blokları), `registerInlineWidget`, `registerCompletion`, `registerHeader`, `registerSelectionAction`, `registerPanel` |
| `/` menüsü ve sağ tık menüleri | `ctx.slash.register`, `ctx.menus.register`, `ctx.canvas.registerMenuItem` |
| Taban / sorgu kaynağı | `ctx.query.registerSource` |
| Ayar ve veri | `ctx.settings`, `ctx.storage` |
| Soru kutuları | `ctx.ui.notice`, `ask`, `confirm`, `choose`, `saveDialog` |
| Dosyalar (metin) | `ctx.vault.read/list/exists/stat` (`vault:read`), `write/mkdir/rename/trash` (`vault:write`) |
| Dizin | `ctx.index.search`, `backlinks`, `ghost`; `ctx.decide` (`index:read`) |
| Ağ | `ctx.net.fetch("https://…")` (`net:<alan adı>` izni; yalnız GET/POST, yönlendirme yok) |
| Diğer | `ctx.events`, `ctx.jobs`, `ctx.theme`, `ctx.i18n`, `ctx.shell.openExternal` (`shell:open`), `ctx.system.clipboard` |

## Henüz olmayanlar (çağırırsanız hata verir)

`webview.create`, genel (sistem) kısayol, tepsi öğesi, ikili dosya okuma/yazma, `index.links/tags/props/blocks/sql/query`. Rust kodu (`ctx.backend`) yalnız yerleşik eklentiler içindir.

## İzinler

`plugin.json` içindeki `permissions` listesi onay penceresinde gösterilir. Yalnız gerçekten kullandığınızı isteyin: `vault:read`, `vault:write`, `index:read`, `notify`, `shell:open`, `clipboard`, `net:<alan adı>` (her alan ayrı yazılır; `net` tek başına kabul edilmez). İzni olmayan çağrı `PermissionError` verir.

Sürümler `x.y.z` biçimindedir. Kapanışta temizlik için ayrıca bir şey yapmanız gerekmez; kendi zamanlayıcı ya da dinleyicilerinizi `ctx.track(() => …)` ile kaydedin.

## Güncelleme notu

Klasöre `changelog.json` koyun: `{"1.1.0": {"en": "What changed", "tr": "Ne değişti"}}`. `entry.mjs` o anki sürümün metnini kayda `notes` olarak yazar; BeHu bunu "Güncelle" düğmesinin yanında gösterir. Dosya kurulmaz, `files` listesine eklemeyin.

## Dizine göndermek

Dosyaları bir GitHub release'ine koyun, sonra:

```bash
node scripts/entry.mjs yolunuz/<id> https://github.com/<siz>/<depo>/releases/download/1.0.0/
```

Çıkan kaydı `index.json` içine ekleyip pull request açın. Önce [LIMITS.md](LIMITS.md) okuyun.
