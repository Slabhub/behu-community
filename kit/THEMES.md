# Tema yapmak

Bir tema, kasada `.behu/themes/<id>/` içinde bir `theme.json` (zorunlu) ve isteğe bağlı bir `theme.css`'tir.

1. `theme-template/` klasörünü kopyalayın; klasör adı ve `id` aynı olsun (küçük harf, rakam, `-`).
2. Kasanızda `.behu/themes/<id>/` içine koyun, Ayarlar → Görünüm'den seçin (kasayı yeniden açmak gerekebilir).
3. `tokens.light` ve `tokens.dark` içindeki renkleri değiştirin. Tek kip yapacaksanız `modes` içinde yalnız onu yazın.

Pakete `README.md` ve `preview.png` (ya da GIF) ekleyin; kurulmadan önce kullanıcıya bunlar gösterilir.

## Ad ve açıklama

`name` ve `description` (isteğe bağlı) düz metin ya da dil başına yazılır: `{ "en": "Night", "tr": "Gece" }`. Uygulamanın dili yoksa İngilizce gösterilir; `en` her zaman bulunsun. Tema listesinde ve dizinde görünür.

## Roller

| Anahtar | Nerede |
|---|---|
| `bg`, `bg-side`, `surface`, `surface-sunk` | sayfa, kenar çubuğu, kart, girinti |
| `border`, `border-strong`, `hover`, `selection`, `overlay` | çizgiler ve durumlar |
| `text`, `text-muted`, `text-faint` | yazı |
| `beam`, `beam-hover`, `beam-soft`, `on-beam` | vurgu rengi ve üstündeki yazı |
| `link`, `tag`, `tag-bg`, `ok`, `warn`, `danger` | anlam renkleri |
| `shadow-1/2/3` | gölgeler |
| `font-ui`, `font-text`, `font-display`, `font-mono` | yazı tipleri |
| `text-h1..h3`, `radius-xs/sm/md/lg` | ölçüler |

Vermediğiniz rol varsayılan "Fener" temasından gelir. `text` ile `bg` arasında en az 4,5:1 karşıtlık tutturun.

Obsidian temanız varsa BeHu içe aktarabilir; dizine Obsidian biçiminde (`manifest.json` + `theme.css`) tema da gönderilebilir.

## Güncelleme notu

Tema klasörüne `changelog.json` koyun: `{"1.1.0": {"en": "What changed", "tr": "Ne değişti"}}`. `scripts/entry.mjs` o anki sürümün metnini `index.json` kaydına `notes` olarak yazar; dosya kurulmaz.
