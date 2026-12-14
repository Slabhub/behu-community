# Excalidraw (BeHu eklentisi)

[Excalidraw](https://github.com/excalidraw/excalidraw) (MIT) çizimlerini BeHu içinde açar ve düzenler. Ağa hiç çıkmaz.

## Kullanım
- **Yeni çizim:** “Yeni” menüsü, komut paleti ya da notta `/çizim`.
- **Nota gömme:** `![[Çizim.excalidraw]]` çizimin son görüntüsünü gösterir; tıklayınca çizim açılır. Görüntü her kayıtta `Çizim.excalidraw.svg` olarak yanına yazılır.
- **Bağlantı:** `[[Çizim.excalidraw]]`.
- **Obsidian çizimleri** (`.excalidraw.md`) salt okunur açılır; “Kopyasını düzenle” ile `.excalidraw` kopyası oluşturulur.

Mermaid'den içe aktarma ve Türkçe/İngilizce dışındaki arayüz dilleri pakete alınmadı.

## English
Opens and edits Excalidraw drawings inside BeHu, with no network access. `![[Drawing.excalidraw]]` embeds the latest picture; clicking it opens the drawing.

## 1.3.0

- Menüler ve düğmeler uygulamanın dilini izler (`lang/en.json`, `lang/tr.json`; diğer dillerde İngilizce). / Menus and buttons follow the app language; English is the fallback.

## 1.2.0

- Seçili şeklin üstünde "Dosya bağla" düğmesi; bağlı şeklin altında dosya adı (tıkla: yanda açılır, ×: bağlantıyı kaldır). Not dışındaki dosyalar da bağlanabilir. / A "Link file" button above the selection; linked shapes show the file name (click to open, × to unlink). Any file can be linked.

## 1.1.0

- "Not bağla": şekle ya da boş alana not bağlantısı; tıklayınca not yanda açılır. Bağlantıya elle `[[Not adı]]` de yazılabilir. / Link notes to shapes; click to open beside.
- Yazı tipleri eklentinin içinde (Çince Xiaolai hariç): ağ gerekmez. / Fonts ship inside, no network needed.
