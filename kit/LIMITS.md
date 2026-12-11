# Sınırlar ve güvenlik

## Dürüst olalım: kum havuzu yok

Eklenti kodu uygulamayla aynı web görünümünde çalışır. Aşağıdaki sınırlar iyi niyetli hatayı, dikkatsiz paketi ve en kolay kötüye kullanım yollarını kapatır; **etkinleştirilmiş kötü niyetli bir eklentiyi tam olarak durduramaz** (uygulamanın iç komutlarını doğrudan çağırmayı deneyebilir). Bu yüzden eklentiler kapalı gelir, kullanıcı tek tek açar ve dizine girmeden önce kod okunur. Yalnız güvendiğiniz eklentiyi açın.

## Uygulamanın zorladıkları

- **Onay bu bilgisayarda saklanır.** Başkasından gelen bir kasa, eklentileri açık olarak gelemez.
- **Ağ:** yalnız `ctx.net.fetch`, yalnız `https`, yalnız `net:<alan adı>` izniyle onaylanan alan adı; yerel ağ ve bu bilgisayar kapalı; yönlendirme izlenmez; GET/POST; 1 MB gönderim, 5 MB yanıt, 15 sn. Sayfanın kendi `fetch`/`WebSocket`'i içerik güvenlik politikasıyla (CSP) engellidir. Uzak görseller (`<img>`) yüklenebilir.
- **Kod:** sayfa yalnız uygulamanın ve etkinleştirilen eklentinin kodunu çalıştırır; satır içi olay işleyicileri ve uzak betikler çalışmaz.
- **Dosyalar:** yollar kasa içinde kalır; `vault` API'si `.behu/`, `.obsidian/`, `.git/` içine yazamaz. BeHu program çalıştırabilecek dosyaları (`.app`, `.command`, `.sh`, kısayollar …) sistemle açmaz.
- **İzinler:** izinsiz çağrı hata verir; yeni izin ya da değişen `main.js` yeniden onay ister.
- **Dizin:** her dosya sha256 ile doğrulanır. Temalar yalnız stildir ve ağdan `@import` / uzak stil yükleyemez.
- `behu.` ve `core.` kimlikleri uygulamaya aittir.

## Dizine alınma kuralları

Otomatik denetim (`scripts/check.mjs`) bunları reddeder:
- Tauri iç arayüzlerine erişim (`__TAURI…`).
- `eval`, `new Function`, uzaktan kod yükleme.
- `ctx.net.fetch` dışında ağ kullanımı (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`).
- Okunamayacak kadar küçültülmüş ya da karartılmış kod, 1 MB üstü `main.js`.

- `README.md` ya da önizleme resmi olmayan paket.

İnceleyen kişinin baktıkları:
- Açıklama yaptığı işle uyuşuyor mu; istenen her izin ve her `net:` alanı gerekli mi.
- Kullanıcının notlarını sormadan değiştirmiyor, silmiyor ya da dışarı göndermiyor.
- Reklam, izleme, ücretli özelliğe zorlama yok.

Bir eklenti kuralı sonradan çiğnerse dizinden çıkarılır.
