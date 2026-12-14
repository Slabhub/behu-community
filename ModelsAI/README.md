# ModelsAI: topluluk model paketleri / community model packs

`packs.json` yalnız model verisidir. BeHu onu yalnız kullanıcı "Güncelle" dediğinde indirir; hiçbir model kendiliğinden kurulmaz.
It is model data only. BeHu fetches it only when the user presses "Update"; nothing is installed by itself.

- `packs`: `id`, `name` / `description` (`{"en","tr"}`), `lang` (`tr`, `en`, `multi`), `min_ram_gb`, `default`, `picks` (`embed`, `generate`, `rerank`, `stt`, `tts` -> model id).
- Her `lang` + `min_ram_gb` için en çok bir varsayılan paket. / At most one default pack per `lang` + `min_ram_gb`.
- `picks`: BeHu'daki yerleşik modeller ya da `models` listesindekiler. / Built-in models or ones listed in `models`.
- `models`: `src-tauri/engines/*/engine.json` alanları. / The same fields.
  - Metin modelleri: `runner` `gguf`; `kind`: `embed`, `generate`, `rerank`, `decide`. / Text models use the `gguf` runner.
  - Konuşma modelleri (yalnız veri): `runner` `sherpa-onnx`, `kind` `stt`/`tts`, `family` `whisper` | `vits-piper` | `vits-lexicon`. / Speech models are data files only; the program is BeHu's own pinned sherpa-onnx.
  - `requires` (isteğe bağlı / optional): `{"llama.cpp": "<build>", "sherpa-onnx": "<version>", "ffmpeg": true}`.
  - Konuşma modeli içeren bir listeyi eski BeHu sürümleri tümden reddeder. / Older BeHu versions refuse a whole list that has speech models.
  - Yalnız Hugging Face; `hf.rev` 40 haneli commit; her dosyada `size` ve `sha256`. / Hugging Face only, a pinned commit, size and sha256 for every file.
  - Yerleşik bir kimlik kullanılamaz; program ve argüman yoktur. / No built-in ids, no programs or arguments.

Tek bir hatalı kayıt dosyanın tümünü geçersiz kılar. / One bad entry refuses the whole file.
Denetim / Check: `cd src-tauri && cargo test packs`.

Optional top-level `"notes": {"en": "...", "tr": "..."}`: what changed; BeHu shows it next to the packs Update button.
