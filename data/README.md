# data/

ENTSO-E verisinin statik kopyası. `scripts/fetch_entsoe.py` yazar, `.github/workflows/entsoe.yml`
yaklaşık yarım saatte bir günceller. Canlı backend (`server.py`) yoksa ön yüz (`js/api.js`)
bu dosyalara düşer.

| Klasör | Dosya | İçerik | Değişme sıklığı |
|---|---|---|---|
| `static/` | `plants.json` | Santral, ünite ve nehir istasyonu tanımları (santral listesinin tek kaynağı) | Nadiren |
| `live/` | `generation.json` | Ünite bazlı üretim serileri (son ~30 gün) | Her çalışmada |
| `live/` | `outages.json` | Kesinti bildirimleri (A77/A80) | Her çalışmada |
| `live/` | `be-nuclear.json` | Belçika toplam nükleer üretim serisi (son 7 gün) | Her çalışmada |
| `snapshots/` | `be-generation-mix.json`, `fr-generation-mix.json` | Anlık üretim karması (tek zaman noktası) | Her çalışmada |

- JSON dosyaları girintisiz (kompakt) yazılır; okumak için `python3 -m json.tool dosya.json`.
- `generation.json` ve `outages.json` içinde `plants`/`areas` tekrarı yoktur, santral bilgisi `static/plants.json`'dadır.
- Dosya yolları `scripts/fetch_entsoe.py`, `js/api.js` ve `sw.js` içinde geçer; bir klasörü taşırsanız üçünü birlikte güncelleyin.
