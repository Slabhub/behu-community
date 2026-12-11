# BeHu topluluk dizini / community directory

Eklenti ya da tema yazacaksanız **[başlangıç kitiyle](kit/README.md)** başlayın. / Start with the **[starter kit](kit/README.md)**.

`index.json` BeHu'nun gösterdiği tema ve eklenti listesidir. Her dosya bir sha256 taşır: kurulan, incelenenle birebir aynıdır.

## Paket eklemek (pull request)

1. Dosyaları kendi deponuzda bir GitHub **release**'ine koyun. Tema: `theme.css`, `manifest.json`. Eklenti: `plugin.json`, `main.js`, isteğe bağlı `styles.css`, `lang/<dil>.json`.
2. `node scripts/entry.mjs <klasör> <release adresi>/` kaydı hazırlar (adresler ve sha256 özetleri); çıktıyı `index.json` içine ekleyin.
3. `node scripts/check.mjs` çalıştırın, pull request açın. Birleştirmeyi dizin sahibi yapar.

```json
{ "id": "ayse.sayac", "name": "Sayaç", "author": "ayse", "description": "Sözcük sayar.", "version": "1.0.0", "permissions": ["vault:read"],
  "files": [
    { "path": "plugin.json", "url": "https://github.com/ayse/behu-sayac/releases/download/1.0.0/plugin.json", "sha256": "…64 onaltılık…" },
    { "path": "main.js", "url": "https://github.com/ayse/behu-sayac/releases/download/1.0.0/main.js", "sha256": "…" }
  ] }
```

Kurallar: eklenti kimliği `<yazar>.<ad>` (küçük harf; `behu.` ayrılmıştır). `plugin.json` içindeki kimlik, sürüm ve izinler kayıtla uyuşmalıdır. Eklentiler uygulamanın içinde, kum havuzu olmadan çalışır: **birleştirmeden önce kodu okuyun.**

## English

Add an entry to `index.json` in a pull request. Files come from your own GitHub release, each with its sha256. Run `node scripts/check.mjs` first. The owner reviews and merges; plugins are not sandboxed, so the code is read before merging.
