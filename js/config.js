/* ------------------------------------------------------------------
   js/config.js
   All constants, configuration, thresholds, colors, and shared state
   ------------------------------------------------------------------ */

/* ------------------------------------------------------------------
   Tema paleti: <html data-theme="light|dark"> (index.html'deki satır içi
   betik sayfa çizilmeden önce ayarlar). Grafik renkleri CSS'ten okunamadığı
   için burada tutulur; tema değişince sayfa yenilenir.
   ------------------------------------------------------------------ */
const THEME = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const PAL = (function () {
  const sets = {
    light: {
      flow: '#1d63b8', flowRgb: '29, 99, 184', power: '#0f766e', powerRgb: '15, 118, 110',
      warn: '#9a6700', bad: '#b42318', ink: '#14213d', muted: '#5b6577',
      surface: '#ffffff', line: '#d6dbe3', grid: '#e6e9ee',
      tipBg: 'rgba(255, 255, 255, 0.97)', tipBorder: 'rgba(20, 33, 61, 0.18)',
      zero: 'rgba(91,101,119,.55)', zeroLabel: 'rgba(20,33,61,.65)'
    },
    dark: {
      flow: '#58a6ff', flowRgb: '88, 166, 255', power: '#2bb8a5', powerRgb: '43, 184, 165',
      warn: '#d9a441', bad: '#f2665c', ink: '#e6ecf2', muted: '#8b95a3',
      surface: '#12171e', line: '#232a35', grid: '#1a212b',
      tipBg: 'rgba(10, 14, 19, 0.94)', tipBorder: 'rgba(255, 255, 255, 0.08)',
      zero: 'rgba(139,149,163,.55)', zeroLabel: 'rgba(230,236,242,.65)'
    }
  };
  const p = sets[THEME];
  p.flowA = (a) => 'rgba(' + p.flowRgb + ', ' + a + ')';
  p.powerA = (a) => 'rgba(' + p.powerRgb + ', ' + a + ')';
  // Üretim karması renkleri: açık temada koyulaştırılmış, koyu temada pastel.
  const mixDark = {
    '#7c5cd6': '#a78bfa', '#d99a00': '#fbbf24', '#0e8fd0': '#38bdf8', '#5f9e0b': '#84cc16',
    '#0aa5c0': '#22d3ee', '#10a37a': '#34d399', '#e0590a': '#f97316', '#dc4a4a': '#f87171',
    '#7b8aa0': '#94a3b8', '#6b645f': '#78716c'
  };
  p.mx = (hex) => (THEME === 'dark' && mixDark[hex]) || hex;
  return p;
})();

const API_BASE = 'https://hubeau.eaufrance.fr/api/v2/hydrometrie/';

// İlk değerler yedektir; /api/entsoe/plants yanıtı geldiğinde nehir
// istasyonları backend yapılandırmasından güncellenir.
let STATION_CODES = ['B720000001', 'B720000002'];
const DEFAULT_STATION = STATION_CODES[0];
const DEFAULT_RANGE = '7d';

// Backend'e ulaşılamazsa sayfanın iskeleti yine de çizilebilsin.
const FALLBACK_PLANTS = [
  {
    key: 'chooz', label: 'Chooz', country: 'FR', countryLabel: 'Fransa', order: 1,
    zone: { key: 'FR', eic: '10YFR-RTE------C' },
    units: [
      { key: 'chooz1', label: 'Chooz B1', overviewOrder: 1 },
      { key: 'chooz2', label: 'Chooz B2', overviewOrder: 2 }
    ],
    river: {
      label: 'Meuse – Chooz',
      stations: [
        { code: 'B720000001', name: 'Trou du Diable (DREAL)' },
        { code: 'B720000002', name: 'Île Graviat' }
      ]
    }
  },
  {
    key: 'tihange', label: 'Tihange', country: 'BE', countryLabel: 'Belçika', order: 2,
    zone: { key: 'BE', eic: '10YBE----------2' },
    units: [{ key: 'tihange3', label: 'Tihange 3', overviewOrder: 4 }]
  },
  {
    key: 'doel', label: 'Doel', country: 'BE', countryLabel: 'Belçika', order: 3,
    zone: { key: 'BE', eic: '10YBE----------2' },
    units: [{ key: 'doel4', label: 'Doel 4', overviewOrder: 3 }]
  }
];

const DAY = 86400000;

/* ==================================================================
   YAPILANDIRMA — eşikler, hareketli ortalama, boşluk ve renkler
   Davranışı değiştirmek için yalnızca bu bölümü düzenleyin.
   ================================================================== */
const CONFIG = {
  // Debi eşikleri (m³/s): grafik çizgileri ve durum kartı bu değerleri kullanır.
  thresholds: {
    twoUnits: { value: 22, label: '22 m³/s – 1 ünite durur', color: PAL.warn, labelOffset: 'above' },
    oneUnit:  { value: 20, label: '20 m³/s – 2 ünite durur', color: PAL.bad, labelOffset: 'below' }
  },
  rolling: {
    windowDays: 12,               // hareketli ortalama penceresi (gün)
    resampleMs: 60 * 60 * 1000,   // saatlik yeniden örnekleme adımı
    minCoverage: 0.85,            // pencerede en az bu oranda saatlik veri bulunmalı
    trendLookbackMs: DAY,         // trend karşılaştırması: 24 saat önceki ortalama
    trendEpsilon: 0.25            // bundan küçük fark "sabit" sayılır (m³/s)
  },
  gaps: {
    breakMs: 6 * 60 * 60 * 1000   // bu süreden uzun boşlukta çizgi kesilir
  },
  entsoe: {
    // Backend adresi. Sayfa server.py üzerinden açılıyorsa boş bırakın.
    // Sayfayı file:// ile açarsanız 'http://127.0.0.1:8080' yazın.
    proxyUrl: '',

    generationDays: 30,           // A73 için istenen geriye dönük gün sayısı
    outageBackDays: 30,           // A80/A77 geriye dönük gün
    outageForwardDays: 7,         // planlı dönüşlerin görünmesi için ileri gün
    recentNoticeDays: 7,          // "son 7 gün" bildirim penceresi
    cacheTtlMs: 15 * 60 * 1000,   // tarayıcı tarafı önbellek (backend 15 dk tutar)

    genBreakMs: 2 * 60 * 60 * 1000, // üretim serisinde bu boşlukta çizgi kesilir
    genFreshHours: 6,             // bu saatten eski üretim "bayat" sayılır
    genRequestTimeoutMs: 45000,   // A73 isteği artık beklemiyor; yine de üst sınır
    genPollMs: 30000,             // eksik günler dolarken en fazla 30 sn'de bir
    genPollMaxMs: 30000,          // sabit: geri çekilme yok
    noticeMaxItems: 40,
    productionOverlayDefault: false,

    belgianUnits: [
      { key: 'doel4',    label: 'Doel 4',    nominalMW: 1033 },
      { key: 'tihange3', label: 'Tihange 3', nominalMW: 1038 }
    ],
    belgianTolerance: 50, // MW

    // Çevresel kısıt ipuçları (comment / reason). A95 "ek bilgi" sayılır.
    envPattern: /environ|environmental|[ée]colog|ecological|çevresel|cevresel|milieu/i,

    // Bitki/ünite listesi backend'den (/api/entsoe/plants) gelir.
    unitColors: [PAL.flow, PAL.flowA(0.6), PAL.power, PAL.powerA(0.6)],
    plantColors: { chooz: PAL.flow, tihange: PAL.powerA(0.6), doel: PAL.power },
    neutralColor: PAL.muted,

    // ENTSO-E ReasonCode (A95/B18/B19/B20) çevirileri; bilinmeyen kod ham gösterilir.
    reasonLabels: {
      A95: 'Ek bilgi',
      B18: 'Arıza',
      B19: 'Planlı bakım',
      B20: 'Kapatma'
    },
    kindLabels: {
      planned: 'Planlı bakım',
      forced: 'Arıza / zorunlu kesinti',
      unknown: 'Kesinti'
    }
  },
  colors: {
    rolling: PAL.flowA(0.5), // 12 günlük ortalama çizgisi
    genOverlay: PAL.flowA(0.5), // üretim grafiğindeki debi ortalaması
    compare: [PAL.flow, PAL.power, PAL.flowA(0.6)]
  }
};

const LIVE_WINDOW_DAYS = 30;   // observations_tr yalnızca ~30 gün tutar

// Belçika A75 üretim karması: psrType eşlemesi backend'de yapılır; burada
// yalnızca görünen ad, sıra ve renk tanımlıdır.
const BE_MIX_CATEGORIES = [
  { key: 'biomass', label: 'Biyokütle', color: PAL.mx('#5f9e0b') },
  { key: 'wind', label: 'Rüzgar', color: PAL.mx('#0e8fd0') },
  { key: 'solar', label: 'Güneş', color: PAL.mx('#d99a00') },
  { key: 'nuclear', label: 'Nükleer', color: PAL.mx('#7c5cd6') },
  { key: 'battery', label: 'Batarya', color: PAL.mx('#0aa5c0') },
  { key: 'hydro', label: 'Hidrolik depolama', color: PAL.mx('#10a37a') },
  { key: 'gas', label: 'Gaz', color: PAL.mx('#e0590a') },
  { key: 'oil', label: 'Petrol', color: PAL.mx('#dc4a4a') },
  { key: 'other', label: 'Diğer (Zelzate 2 / Knippegroen)', color: PAL.mx('#7b8aa0') }
];

// Kurulu kapasiteler (MW). Kapasite yüzdesi = anlık MW / bu değer.
const BE_MIX_CAPACITY_MW = {
  wind: 6000,
  biomass: 1000,
  solar: 12000,
  nuclear: 2000,
  hydro: 1000,
  gas: 8000,
  other: 694,
  battery: 862,
  oil: 477
};

// Fransa A75 üretim karması: görünen ad, sıra ve renk.
const FR_MIX_CATEGORIES = [
  { key: 'nuclear', label: 'Nükleer', color: PAL.mx('#7c5cd6') },
  { key: 'hydro', label: 'Hidrolik', color: PAL.mx('#10a37a') },
  { key: 'wind', label: 'Rüzgar', color: PAL.mx('#0e8fd0') },
  { key: 'solar', label: 'Güneş', color: PAL.mx('#d99a00') },
  { key: 'gas', label: 'Gaz', color: PAL.mx('#e0590a') },
  { key: 'biomass', label: 'Biyokütle', color: PAL.mx('#5f9e0b') },
  { key: 'coal', label: 'Kömür', color: PAL.mx('#6b645f') },
  { key: 'oil', label: 'Petrol', color: PAL.mx('#dc4a4a') },
  { key: 'other', label: 'Diğer', color: PAL.mx('#7b8aa0') }
];

const FR_MIX_CAPACITY_MW = {
  nuclear: 61000,
  hydro: 25000,
  wind: 25000,
  solar: 20000,
  gas: 12000,
  biomass: 2000,
  coal: 1800,
  oil: 3000,
  other: 1500
};

// NOT: Hareketli ortalama en az CONFIG.rolling.windowDays gün ister.
// LIVE_WINDOW_DAYS (30) bundan büyük olduğu için ek geçmiş isteği gerekmez.
const ELAB_WINDOW_DAYS = 365;

const REFRESH_MS = 5 * 60 * 1000;   // canlı veri yenileme aralığı
const ELAB_TTL_MS = 60 * 60 * 1000; // günlük veri önbellek ömrü
const REQ_TIMEOUT_MS = 30000;       // yanıtlar büyük (~3 MB)
const REQ_RETRIES = 1;

const LS_STATION = 'hubeau.hydrometrie.station';
const COLORS = { h: PAL.flow, q: PAL.power, d: PAL.flowA(0.6) };

// H ve Q grafikleri için ortak zaman aralıkları
const RANGES = {
  '24h': { label: '24 saat', span: DAY,       tag: 'son 24 saat' },
  '2d':  { label: '2 gün',   span: 2 * DAY,   tag: 'son 2 gün' },
  '7d':  { label: '7 gün',   span: 7 * DAY,   tag: 'son 7 gün' },
  '14d': { label: '2 hafta', span: 14 * DAY,  tag: 'son 2 hafta' },
  '30d': { label: '30 gün',  span: 30 * DAY,  tag: 'son 30 gün' }
};

const TIME_ZONE = 'Europe/Brussels';

const tzName = TIME_ZONE;
const tzOffset = (() => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE, timeZoneName: 'shortOffset'
    }).formatToParts(new Date());
    const part = parts.find((p) => p.type === 'timeZoneName');
    return part ? part.value : '';
  } catch (err) {
    return '';
  }
})();

/* ------------------------------------------------------------------
   DOM Referansları
   ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const ui = {
  banner: $('banner'), bannerTitle: $('bannerTitle'), bannerMsg: $('bannerMsg'),
  stationTabs: $('stationTabs'), stationTitle: $('stationTitle'), stationCode: $('stationCode'),
  tzLabel: $('tzLabel'), updatedLabel: $('updatedLabel'), countdown: $('countdown'),
  refreshBtn: $('refreshBtn'), statusDot: $('statusDot'),
  hero: $('hero'), viewGroup: $('viewGroup'),
  hValue: $('hValue'), hTime: $('hTime'),
  qValue: $('qValue'), qTime: $('qTime'),
  statusCard: $('statusCard'), statusAvg: $('statusAvg'),
  statusBadge: $('statusBadge'), statusTrend: $('statusTrend'),
  cross22: $('cross22'), cross20: $('cross20'),
  reactorGrid: $('reactorGrid'), reactorMeta: $('reactorMeta'),
  plantSections: $('plantSections'), riverSource: $('riverSource'),
  riverPanel: $('riverPanel'),
  rangeGroup: $('rangeGroup'), customRange: $('customRange'),
  fromInput: $('fromInput'), toInput: $('toInput'), applyRange: $('applyRange'),
  rangeWarn: $('rangeWarn'), rangeWarnText: $('rangeWarnText'),
  hCard: $('hCard'), qCard: $('qCard'), dCard: $('dCard'), cmpCard: $('cmpCard'),
  hErr: $('hErr'), qErr: $('qErr'), dErr: $('dErr'), cmpErr: $('cmpErr'),
  hEmpty: $('hEmpty'), qEmpty: $('qEmpty'), dEmpty: $('dEmpty'), cmpEmpty: $('cmpEmpty'),
  hFoot: $('hFoot'), qFoot: $('qFoot'), dFoot: $('dFoot'), cmpFoot: $('cmpFoot'),
  hTag: $('hTag'), qTag: $('qTag'), cmpTag: $('cmpTag')
};

/* ------------------------------------------------------------------
   Merkezi Durum (State)
   ------------------------------------------------------------------ */
const state = {
  code: DEFAULT_STATION,
  range: DEFAULT_RANGE,
  view: 'single',          // 'single' | 'compare'
  custom: null,            // { from, to } — ms
  stations: [],            // [{ code, name }]
  stationNames: new Map(), // code -> configured name
  live: new Map(),         // code -> { h, q, fetchedAt }
  elab: new Map(),         // code -> { points, count, error, fetchedAt }
  plants: [],              // [{ key, label, country, zone, units, river }]
  overviewOrder: [],
  entsoe: null,            // { gen, out, genError, outError, fetchedAt }
  weather: null,           // { current, daily, hourly, fetchedAt }
  mixMode: 'capacity',     // Belçika üretim karması: 'capacity' | 'share'
  frMixMode: 'capacity',   // Fransa üretim karması: 'capacity' | 'share'
  busy: 0
};

const charts = { h: null, q: null, d: null, cmp: null, gen: new Map(), beNuclear: null, weather: null };
const failures = new Map();   // key -> { label, reason }

const UNIT_BY_KEY = new Proxy({
  chooz1: { key: 'chooz1', label: 'Chooz B1' },
  chooz2: { key: 'chooz2', label: 'Chooz B2' },
  doel4: { key: 'doel4', label: 'Doel 4' },
  tihange3: { key: 'tihange3', label: 'Tihange 3' }
}, {
  get(target, prop) {
    if (typeof prop !== 'string') return undefined;
    if (prop in target) return target[prop];
    for (const p of (state.plants || [])) {
      const u = (p.units || []).find((unit) => unit.key === prop);
      if (u) return u;
    }
    return { key: prop, label: prop };
  }
});
