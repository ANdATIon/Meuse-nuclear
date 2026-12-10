# Reaktörler · Chooz, Tihange, Doel

Meuse (Maas) nehri boyunca üç nükleer santralin (Chooz, Tihange, Doel) durumunu tek sayfada izleyen,
Türkçe bir panel. Reaktör üretimi, kullanılabilir güç ve kesinti bildirimleri
[ENTSO-E Transparency Platform](https://transparency.entsoe.eu/)'dan, nehir su seviyesi ve debisi
[Hub'Eau](https://hubeau.eaufrance.fr/page/api-hydrometrie)'dan gelir. Telefona eklenebilen bir PWA'dır
(çevrimdışı açılır) ve açık/koyu tema destekler.

## Ne gösteriyor

- **Reaktör kartları:** Chooz B1, B2, Doel 4, Tihange 3 için net üretim, kullanılabilir güç, durum ve son 7 gün
  (sparkline üzerinde fare veya parmakla değer okunur).
- **Üretim karması:** Fransa ve Belçika için anlık üretim türü dağılımı (kapasite veya pay yüzdesi).
- **Santral bölümleri:** Zaman aralığı seçilebilen (24 saat – 30 gün veya özel) üretim grafikleri ve kesinti
  bildirimleri (planlı/plansız, MW, neden).
- **Chooz için nehir paneli:** Su seviyesi (H), debi (Q), 365 günlük ortalama debi, iki istasyon karşılaştırması.
  "Chooz çalışabilir mi?" göstergesi 12 günlük ortalama debiyi 22 m³/s ve 20 m³/s eşikleriyle karşılaştırır.
  Gösterge amaçlıdır; resmi karar EDF ve Fransız-Belçika Meuse anlaşmasına göre verilir.
- **Hava durumu:** Chooz bölgesi için [Open-Meteo](https://open-meteo.com/) ile güncel durum, tahmin ve yağış–debi grafiği.

## Nasıl çalışıyor

Proje derleme adımı olmayan, düz HTML, CSS ve JavaScript'ten oluşur (grafikler için Chart.js, CDN'den).
Veri iki yoldan gelir:

1. **Canlı backend (`server.py`):** ENTSO-E API'sini vekil olarak çağırır, token tarayıcıya hiç ulaşmaz.
   Yanıtlar bellekte en az 15 dakika önbelleklenir.
2. **Statik yedek (`data/`):** Backend yoksa (örneğin GitHub Pages) ön yüz `data/` altındaki JSON dosyalarına düşer.
   Bunları `scripts/fetch_entsoe.py` üretir, GitHub Action'ı (`.github/workflows/entsoe.yml`) yaklaşık yarım
   saatte bir çalıştırıp `main`'e commit'ler. Hub'Eau ve Open-Meteo doğrudan tarayıcıdan çağrılır.

```
index.html, styles.css      Sayfa ve stiller (açık/koyu tema, duyarlı yerleşim)
js/
  config.js                 Sabitler, eşikler, tema paleti
  api.js                    ENTSO-E (canlı → statik yedek) ve Hub'Eau istekleri
  river.js, weather.js      Nehir ve hava durumu verisi
  entsoe.js                 Santral, üretim ve kesinti verisi
  charts.js                 Chart.js grafikleri ve eklentileri
  ui.js, main.js            Arayüz çizimi, başlatma, yenileme
server.py                   Statik dosya + ENTSO-E vekil sunucusu
scripts/fetch_entsoe.py     data/ dosyalarını üretir (Action çalıştırır)
data/                       ENTSO-E statik kopyası (ayrıntı: data/README.md)
sw.js, manifest.json        Service worker ve PWA tanımı
```

## Yerelde çalıştırma

Yalnızca arayüze bakmak için (canlı backend olmadan, `data/` yedeğiyle):

```bash
python3 -m http.server 8000
```

Tarayıcıda `http://localhost:8000` açılır. Canlı ENTSO-E verisi için bir
[ENTSO-E API token](https://transparency.entsoe.eu/) gerekir:

```bash
ENTSOE_TOKEN=... python3 server.py
```

Sunucu varsayılan olarak `http://127.0.0.1:8080` adresinde çalışır. Ek ayarlar (`ENTSOE_CACHE_TTL`, `PORT`, `HOST`,
`ALLOWED_ORIGINS`, santral EIC kodları vb.) `server.py` dosyasının başındaki açıklamada listelenir.
Backend'i başka bir adreste çalıştırıyorsanız `js/config.js` içindeki `proxyUrl` değerini ayarlayın.

## Yayınlama (GitHub Pages)

Site `main` dalından GitHub Pages ile yayınlanır; ayrı bir derleme gerekmez. Veri güncellemeleri için:

1. Depo **Settings → Secrets and variables → Actions** altında `ENTSOE_TOKEN` adlı bir secret ekleyin.
2. `Update ENTSO-E Data` iş akışı otomatik çalışır (gerekirse Actions sekmesinden elle de tetiklenebilir).

Dosya adlarını veya `data/` yollarını değiştirirseniz `scripts/fetch_entsoe.py`, `js/api.js` ve `sw.js`
içindeki yolları birlikte güncelleyin. Service worker uygulama kabuğunu önce ağdan alır; yine de büyük bir
değişiklikten sonra `sw.js` içindeki `CACHE_NAME` sürümünü artırın.

## Tema ve görünüm

Üst şeritteki düğmeyle açık/koyu tema değiştirilir. İlk açılışta cihazın tercihi kullanılır, seçim tarayıcıda
saklanır. Grafik renkleri CSS'ten okunamadığı için `js/config.js` içindeki `PAL` paletinde tutulur; tema
değişince sayfa yenilenir. Yeni bir renk eklerken hem CSS değişkenlerini (`styles.css`, `:root` ve
`:root[data-theme="dark"]`) hem de `PAL` paletini güncelleyin.

## Veri kaynakları ve notlar

- ENTSO-E: A73 (ünite bazlı gerçekleşen üretim), A75 (türe göre üretim), A77/A80 (kesinti bildirimleri).
  Tüm saatler Europe/Brussels saat diliminde gösterilir.
- Hub'Eau Hidrometri: `observations_tr` (yaklaşık son 30 gün, anlık) ve `obs_elab` (günlük ortalama).
  Ham birimler mm ve l/s, ekranda m ve m³/s'ye çevrilir.
- Santral ve ünite listesinin tek kaynağı `data/static/plants.json` (backend'de `server.py` içindeki `PLANTS`).
