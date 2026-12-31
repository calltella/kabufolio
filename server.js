import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Verified popular Japanese mutual funds (投資信託 — 8-character association codes)
const POPULAR_FUNDS = [
  {
    symbol: '0331418A',
    name: 'eMAXIS Slim 全世界株式（オール・カントリー）',
    enName: 'eMAXIS Slim All Country',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['オルカン', 'おるかん', 'オールカントリー', '全世界', 'emaxis', 'slim', '投資信託', '投信', 'ideco', 'イデコ', '0331418a'],
  },
  {
    symbol: '03311187',
    name: 'eMAXIS Slim 米国株式（S&P500）',
    enName: 'eMAXIS Slim US Equity S&P500',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['s&p500', 'sp500', '米国株式', 'emaxis', 'slim', '投資信託', '投信', 'ideco', 'イデコ', '03311187'],
  },
  {
    symbol: '9I31123A',
    name: '楽天・プラス・オールカントリー株式インデックス・ファンド',
    enName: 'Rakuten Plus All Country',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['楽天オルカン', '楽天プラス', 'オルカン', 'オールカントリー', '投資信託', '投信', 'ideco', 'イデコ', '9i31123a'],
  },
  {
    symbol: '9I31223A',
    name: '楽天・プラス・S&P500インデックス・ファンド',
    enName: 'Rakuten Plus S&P500',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['楽天s&p500', '楽天プラス', 'sp500', '投資信託', '投信', 'ideco', 'イデコ', '9i31223a'],
  },
  {
    symbol: '89311199',
    name: 'SBI・V・S&P500インデックス・ファンド',
    enName: 'SBI V S&P500',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['sbi', 'sbiv', 's&p500', 'sp500', '投資信託', '投信', 'ideco', 'イデコ', '89311199'],
  },
  {
    symbol: '8931217C',
    name: 'SBI・全世界株式インデックス・ファンド（雪だるま）',
    enName: 'SBI World Equity Index',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['sbi', '全世界', '雪だるま', 'ideco', 'イデコ', '確定拠出年金', '投資信託', '投信', '8931217c'],
  },
  {
    symbol: '9I312179',
    name: '楽天・全米株式インデックス・ファンド（楽天VTI）',
    enName: 'Rakuten US Total Stock VTI',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['楽天vti', '全米株式', 'vti', '楽天', 'ideco', 'イデコ', '投資信託', '投信', '9i312179'],
  },
  {
    symbol: '9I311179',
    name: '楽天・全世界株式インデックス・ファンド（楽天VT）',
    enName: 'Rakuten World Stock VT',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['楽天vt', '全世界株式', 'vt', '楽天', 'ideco', 'イデコ', '投資信託', '投信', '9i311179'],
  },
  {
    symbol: '9I31223C',
    name: '楽天・プラス・日経225インデックス・ファンド',
    enName: 'Rakuten Plus Nikkei 225',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['楽天プラス', '日経225', 'ideco', 'イデコ', '投資信託', '投信', '9i31223c'],
  },
  {
    symbol: '4731B15C',
    name: 'たわらノーロード 先進国株式',
    enName: 'Tawara No-Load Developed Equity',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['たわら', 'たわらノーロード', '先進国株式', 'ideco', 'イデコ', '確定拠出年金', '投資信託', '投信', '4731b15c'],
  },
  {
    symbol: '79311114',
    name: '三井住友・DCつみたてNISA・全海外株インデックスファンド',
    enName: 'SMDAM DC Foreign Equity Index',
    exchange: '投資信託 (DC/iDeCo)',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['dc', '確定拠出年金', 'ideco', 'イデコ', '三井住友', '全海外株', '投資信託', '投信', '79311114'],
  },
  {
    symbol: '7931211C',
    name: '三井住友・DCつみたてNISA・日本株インデックスファンド',
    enName: 'SMDAM DC Japan Equity Index',
    exchange: '投資信託 (DC/iDeCo)',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['dc', '確定拠出年金', 'ideco', 'イデコ', '三井住友', '日本株', '投資信託', '投信', '7931211c'],
  },
  {
    symbol: '04314224',
    name: 'DCダイワ S&P500インデックス',
    enName: 'DC Daiwa S&P500 Index',
    exchange: '投資信託 (DC/iDeCo)',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['dc', 'ダイワ', '大和', 's&p500', '確定拠出年金', 'ideco', 'イデコ', '投資信託', '投信', '04314224'],
  },
  {
    symbol: '01312022',
    name: '野村 外国株式インデックスF（確定拠出年金）',
    enName: 'Nomura DC Foreign Equity Index',
    exchange: '投資信託 (DC/iDeCo)',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['dc', '野村', '外国株式', '確定拠出年金', 'ideco', 'イデコ', '投資信託', '投信', '01312022'],
  },
  {
    symbol: '2931113C',
    name: 'ニッセイ 外国株式インデックスファンド＜購入・換金手数料なし＞',
    enName: 'Nissay Foreign Equity Index',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['ニッセイ', '外国株式', '先進国', 'ideco', 'イデコ', '投資信託', '投信', '2931113c'],
  },
  {
    symbol: '03319172',
    name: 'eMAXIS Slim 先進国株式インデックス（除く日本）',
    enName: 'eMAXIS Slim Developed Equity',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['先進国株式', 'emaxis', 'slim', 'ideco', 'イデコ', '投資信託', '投信', '03319172'],
  },
  {
    symbol: '03312175',
    name: 'eMAXIS Slim バランス（8資産均等型）',
    enName: 'eMAXIS Slim Balance 8 Assets',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['8資産', 'バランス', 'emaxis', 'slim', 'ideco', 'イデコ', '投資信託', '投信', '03312175'],
  },
  {
    symbol: '04311181',
    name: 'iFreeNEXT FANG+インデックス',
    enName: 'iFreeNEXT FANG+ Index',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['fang+', 'fang', 'ファング', 'ifreenext', '投資信託', '投信', '04311181'],
  },
  {
    symbol: '9C311125',
    name: 'ひふみプラス',
    enName: 'Hifumi Plus',
    exchange: '投資信託',
    currency: 'JPY',
    assetType: 'fund',
    keywords: ['ひふみ', 'ひふみプラス', 'hifumi', 'ideco', 'イデコ', '投資信託', '投信', '9c311125'],
  },
];

// Popular Japanese & US stocks / ETFs directory
const POPULAR_STOCKS = [
  { symbol: '7203.T', name: 'トヨタ自動車', enName: 'Toyota Motor', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['トヨタ', 'とよた', 'toyota', '7203'] },
  { symbol: '6758.T', name: 'ソニーグループ', enName: 'Sony Group', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['ソニー', 'そにー', 'sony', '6758'] },
  { symbol: '9984.T', name: 'ソフトバンクグループ', enName: 'SoftBank Group', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['ソフトバンク', 'そふとばんく', 'softbank', '9984'] },
  { symbol: '8306.T', name: '三菱UFJフィナンシャル・グループ', enName: 'Mitsubishi UFJ', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['三菱ufj', 'みつぶし', 'mufg', '銀行', '8306'] },
  { symbol: '7974.T', name: '任天堂', enName: 'Nintendo', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['任天堂', 'にんてんどう', 'nintendo', '7974'] },
  { symbol: '9983.T', name: 'ファーストリテイリング', enName: 'Fast Retailing', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['ファーストリテイリング', 'ユニクロ', 'uniqlo', '9983'] },
  { symbol: '6861.T', name: 'キーエンス', enName: 'Keyence', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['キーエンス', 'きーえんす', 'keyence', '6861'] },
  { symbol: '8035.T', name: '東京エレクトロン', enName: 'Tokyo Electron', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['東京エレクトロン', 'とうきょうえれくとろん', 'tel', '半導体', '8035'] },
  { symbol: '6501.T', name: '日立製作所', enName: 'Hitachi', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['日立', 'ひたち', 'hitachi', '6501'] },
  { symbol: '9432.T', name: '日本電信電話 (NTT)', enName: 'NTT', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['ntt', '日本電信電話', '通信', '9432'] },
  { symbol: '9433.T', name: 'KDDI', enName: 'KDDI', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['kddi', 'au', '通信', '9433'] },
  { symbol: '8058.T', name: '三菱商事', enName: 'Mitsubishi Corp', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['三菱商事', '商社', 'mitsubishi', '8058'] },
  { symbol: '8001.T', name: '伊藤忠商事', enName: 'ITOCHU', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['伊藤忠', 'いとうちゅう', '商社', 'itochu', '8001'] },
  { symbol: '4063.T', name: '信越化学工業', enName: 'Shin-Etsu Chemical', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['信越化学', 'しんえつ', '4063'] },
  { symbol: '4502.T', name: '武田薬品工業', enName: 'Takeda Pharmaceutical', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['武田', 'たけだ', 'takeda', '4502'] },
  { symbol: '6098.T', name: 'リクルートホールディングス', enName: 'Recruit Holdings', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['リクルート', 'りくるーと', 'recruit', '6098'] },
  { symbol: '2914.T', name: '日本たばこ産業 (JT)', enName: 'Japan Tobacco', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['jt', '日本たばこ', '高配当', '2914'] },
  { symbol: '7011.T', name: '三菱重工業', enName: 'Mitsubishi Heavy Industries', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['三菱重工', 'みつぶしじゅうこう', 'mhi', '7011'] },
  { symbol: '6857.T', name: 'アドバンテスト', enName: 'Advantest', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['アドバンテスト', '半導体', 'advantest', '6857'] },
  { symbol: '4755.T', name: '楽天グループ', enName: 'Rakuten Group', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['楽天', 'らくてん', 'rakuten', '4755'] },
  { symbol: '8316.T', name: '三井住友フィナンシャルグループ', enName: 'SMFG', exchange: '東証プライム', currency: 'JPY', assetType: 'stock', keywords: ['三井住友', 'smbc', 'smfg', '銀行', '8316'] },
  { symbol: 'AAPL', name: 'アップル', enName: 'Apple', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['アップル', 'あっぷる', 'apple', 'aapl'] },
  { symbol: 'NVDA', name: 'エヌビディア', enName: 'NVIDIA', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['エヌビディア', 'nvidia', 'nvda', 'ai', '半導体'] },
  { symbol: 'MSFT', name: 'マイクロソフト', enName: 'Microsoft', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['マイクロソフト', 'microsoft', 'msft'] },
  { symbol: 'GOOGL', name: 'アルファベット (Google)', enName: 'Alphabet', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['グーグル', 'アルファベット', 'google', 'alphabet', 'googl'] },
  { symbol: 'AMZN', name: 'アマゾン・ドット・コム', enName: 'Amazon', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['アマゾン', 'amazon', 'amzn'] },
  { symbol: 'TSLA', name: 'テスラ', enName: 'Tesla', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['テスラ', 'tesla', 'tsla'] },
  { symbol: 'META', name: 'メタ・プラットフォームズ', enName: 'Meta', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['メタ', 'meta', 'facebook'] },
  { symbol: 'VOO', name: 'バンガード・S&P500 ETF', enName: 'Vanguard S&P 500 ETF', exchange: 'NYSE Arca', currency: 'USD', assetType: 'stock', keywords: ['voo', 's&p500', 'sp500', 'バンガード', 'etf'] },
  { symbol: 'VTI', name: 'バンガード・トータル・ストック ETF', enName: 'Vanguard Total Stock Market ETF', exchange: 'NYSE Arca', currency: 'USD', assetType: 'stock', keywords: ['vti', '全米株式', 'バンガード', 'etf'] },
  { symbol: 'QQQ', name: 'インベスコ QQQ トラスト', enName: 'Invesco QQQ', exchange: 'NASDAQ', currency: 'USD', assetType: 'stock', keywords: ['qqq', 'ナスダック', 'nasdaq', 'etf'] },
  { symbol: '1306.T', name: 'NEXT FUNDS TOPIX連動型上場投信', enName: 'NEXT FUNDS TOPIX ETF', exchange: '東証ETF', currency: 'JPY', assetType: 'stock', keywords: ['topix', 'トピックス', '1306', 'etf'] },
  { symbol: '1321.T', name: 'NEXT FUNDS 日経225連動型上場投信', enName: 'NEXT FUNDS Nikkei 225 ETF', exchange: '東証ETF', currency: 'JPY', assetType: 'stock', keywords: ['日経225', '日経平均', '1321', 'etf'] },
];

const POPULAR_ALL = [...POPULAR_FUNDS, ...POPULAR_STOCKS];
const POPULAR_BY_SYMBOL = new Map(POPULAR_ALL.map((s) => [s.symbol, s]));

// Simple TTL in-memory cache for upstream market quotes
const cache = new Map();
function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}
function setCache(key, value, ttlMs) {
  if (cache.size > 600) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

const VALID_SYMBOL_RE = /^[A-Z0-9.^=-]{1,20}$/;
// Japanese Investment Trust Association 8-char code (e.g., 0331418A, 03311187, 9I31123A)
const JP_FUND_CODE_RE = /^(?=(?:.*\d){4,})[0-9A-Z]{8}$/;

function isJapaneseFundCode(symbol) {
  return JP_FUND_CODE_RE.test(symbol);
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function parseJpNumber(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/[,円%\s]/g, '').replace(/^\+/, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function formatYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function parseFundHistoryRows(html) {
  const rows = [];
  const rowMatches = html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g);
  for (const m of rowMatches) {
    const cells = [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) =>
      decodeHtmlEntities(c[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
    );
    if (cells.length < 2) continue;
    const dateMatch = cells[0].match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!dateMatch) continue;
    const nav = parseJpNumber(cells[1]);
    if (nav === null) continue;
    const diff = cells[2] ? parseJpNumber(cells[2]) : null;
    const netAssets = cells[3] ? parseJpNumber(cells[3]) : null;
    const time = Date.UTC(
      Number(dateMatch[1]),
      Number(dateMatch[2]) - 1,
      Number(dateMatch[3])
    );
    rows.push({
      dateStr: cells[0],
      time,
      close: nav,
      diff,
      netAssetsMillion: netAssets,
    });
  }
  return rows;
}

function extractFundPageTitle(html, fallbackCode) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  if (!h1) return fallbackCode;
  const text = decodeHtmlEntities(h1.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  if (!text || text.includes('表示できません')) return null;
  return text.replace(/の(基準価額・投資信託情報|時系列・基準価額推移|基準価額).*$/, '').trim();
}

function extractFundMeta(html) {
  const dls = [...html.matchAll(/<dl[^>]*>([\s\S]*?)<\/dl>/g)].map((m) =>
    decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
  );

  let netAssetsMillion = null;
  let trustFee = null;
  let totalReturn1y = null;
  let latestDividend = null;
  let settlementFrequency = null;
  let changePercentFromPage = null;

  for (const dl of dls) {
    if (dl.startsWith('前日比')) {
      const pctMatch = dl.match(/\(\s*([+-]?\d+(?:\.\d+)?)\s*%\s*\)/);
      if (pctMatch) changePercentFromPage = Number(pctMatch[1]);
    } else if (dl.startsWith('純資産残高') && dl.includes('百万円') && netAssetsMillion === null) {
      const m = dl.match(/([\d,]+)\s*百万円/);
      if (m) netAssetsMillion = parseJpNumber(m[1]);
    } else if (dl.startsWith('信託報酬') && trustFee === null) {
      const m = dl.match(/(\d+(?:\.\d+)?)\s*%/);
      if (m) trustFee = `${m[1]}%`;
    } else if (dl.startsWith('トータルリターン') && dl.includes('1年') && totalReturn1y === null) {
      const m = dl.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
      if (m) totalReturn1y = Number(m[1]);
    } else if (dl.startsWith('直近分配金') && latestDividend === null) {
      const m = dl.match(/([\d,]+)\s*円/);
      if (m) latestDividend = parseJpNumber(m[1]);
    } else if (dl.startsWith('決算頻度') && settlementFrequency === null) {
      const m = dl.match(/(\d+)\s*回/);
      if (m) settlementFrequency = `年${m[1]}回`;
    }
  }

  return {
    netAssetsMillion,
    trustFee,
    totalReturn1y,
    latestDividend,
    settlementFrequency,
    changePercentFromPage,
  };
}

async function fetchJapaneseFundQuote(code, rangeKey = '1mo', includeMeta = false) {
  const cacheKey = `fund:${code}:${rangeKey}:${includeMeta ? 'full' : 'lite'}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const now = new Date();
  const toStr = formatYmd(now);

  let fromDate = new Date(now);
  let timeFrame = 'd';
  let maxPages = 1;
  let sliceLimit = 22;

  if (rangeKey === '5d') {
    fromDate.setDate(now.getDate() - 21);
    timeFrame = 'd';
    maxPages = 1;
    sliceLimit = 7;
  } else if (rangeKey === '1mo') {
    fromDate.setDate(now.getDate() - 45);
    timeFrame = 'd';
    maxPages = 2;
    sliceLimit = 24;
  } else if (rangeKey === '3mo') {
    fromDate.setMonth(now.getMonth() - 4);
    timeFrame = 'w';
    maxPages = 1;
    sliceLimit = 14;
  } else if (rangeKey === '6mo') {
    fromDate.setMonth(now.getMonth() - 7);
    timeFrame = 'w';
    maxPages = 2;
    sliceLimit = 27;
  } else {
    // 1y
    fromDate.setFullYear(now.getFullYear() - 1);
    fromDate.setDate(fromDate.getDate() - 14);
    timeFrame = 'w';
    maxPages = 3;
    sliceLimit = 54;
  }

  const fromStr = formatYmd(fromDate);
  const historyUrls = [];
  for (let p = 1; p <= maxPages; p++) {
    historyUrls.push(
      `https://finance.yahoo.co.jp/quote/${encodeURIComponent(
        code
      )}/history?from=${fromStr}&to=${toStr}&timeFrame=${timeFrame}&page=${p}`
    );
  }

  const fetchPromises = historyUrls.map((u) =>
    fetch(u, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: AbortSignal.timeout(9000),
    }).then((r) => (r.ok ? r.text() : ''))
  );

  // Also fetch latest daily page when using weekly timeframe so latest daily diff is exact
  const needDailyHead = timeFrame === 'w';
  if (needDailyHead) {
    fetchPromises.push(
      fetch(`https://finance.yahoo.co.jp/quote/${encodeURIComponent(code)}/history`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        signal: AbortSignal.timeout(9000),
      }).then((r) => (r.ok ? r.text() : ''))
    );
  }

  if (includeMeta) {
    fetchPromises.push(
      fetch(`https://finance.yahoo.co.jp/quote/${encodeURIComponent(code)}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        signal: AbortSignal.timeout(9000),
      }).then((r) => (r.ok ? r.text() : ''))
    );
  }

  const htmlResults = await Promise.all(fetchPromises);
  const historyHtmls = htmlResults.slice(0, historyUrls.length);
  const dailyHeadHtml = needDailyHead ? htmlResults[historyUrls.length] : historyHtmls[0];
  const detailHtml = includeMeta ? htmlResults[htmlResults.length - 1] : '';

  const seenTimes = new Set();
  const allRows = [];
  for (const h of historyHtmls) {
    if (!h) continue;
    for (const row of parseFundHistoryRows(h)) {
      if (!seenTimes.has(row.time)) {
        seenTimes.add(row.time);
        allRows.push(row);
      }
    }
  }

  const dailyRows = dailyHeadHtml ? parseFundHistoryRows(dailyHeadHtml) : [];
  if (allRows.length === 0 && dailyRows.length === 0) {
    throw new Error(`No mutual fund data found for ${code}`);
  }

  const latestRow = dailyRows[0] || allRows[0];
  const secondDailyRow = dailyRows[1] || allRows[1] || null;
  const price = latestRow.close;
  const change =
    typeof latestRow.diff === 'number'
      ? latestRow.diff
      : secondDailyRow
      ? price - secondDailyRow.close
      : 0;
  const previousClose = price - change;
  const changePercent =
    previousClose > 0 ? Number(((change / previousClose) * 100).toFixed(3)) : 0;

  // Sort oldest -> newest for chart rendering
  const sortedRows = [...(allRows.length > 0 ? allRows : dailyRows)]
    .sort((a, b) => a.time - b.time)
    .slice(-sliceLimit);

  const points = sortedRows.map((r) => ({ time: r.time, close: r.close }));
  const closes = points.map((p) => p.close);

  const known = POPULAR_BY_SYMBOL.get(code);
  const scrapedTitle =
    extractFundPageTitle(detailHtml, code) || extractFundPageTitle(dailyHeadHtml, code);
  const fundMeta = detailHtml ? extractFundMeta(detailHtml) : null;

  if (fundMeta && fundMeta.netAssetsMillion === null && latestRow.netAssetsMillion !== null) {
    fundMeta.netAssetsMillion = latestRow.netAssetsMillion;
  }

  const data = {
    symbol: code,
    name: known?.name || scrapedTitle || code,
    currency: 'JPY',
    exchange: '投資信託',
    assetType: 'fund',
    price,
    previousClose,
    change,
    changePercent:
      fundMeta && typeof fundMeta.changePercentFromPage === 'number'
        ? fundMeta.changePercentFromPage
        : changePercent,
    dayHigh: null,
    dayLow: null,
    fiftyTwoWeekHigh: closes.length > 0 ? Math.max(...closes) : null,
    fiftyTwoWeekLow: closes.length > 0 ? Math.min(...closes) : null,
    volume: null,
    marketTime: latestRow.time,
    points,
    fundMeta: fundMeta
      ? {
          netAssetsMillion: fundMeta.netAssetsMillion,
          trustFee: fundMeta.trustFee,
          totalReturn1y: fundMeta.totalReturn1y,
          latestDividend: fundMeta.latestDividend,
          settlementFrequency: fundMeta.settlementFrequency,
        }
      : latestRow.netAssetsMillion !== null
      ? { netAssetsMillion: latestRow.netAssetsMillion }
      : undefined,
  };

  setCache(cacheKey, data, includeMeta ? 180000 : 90000);
  return data;
}

async function searchJapaneseFundsRemote(q) {
  const cacheKey = `jpfundsearch:${q.toLowerCase()}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://finance.yahoo.co.jp/search/?query=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const m = html.match(/window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/);
    if (!m) return [];
    const state = JSON.parse(m[1]);
    const list = Array.isArray(state?.mainSearchList?.results)
      ? state.mainSearchList.results
      : [];
    const funds = list
      .filter(
        (item) =>
          item?.marketName === '投資信託' &&
          typeof item.code === 'string' &&
          VALID_SYMBOL_RE.test(item.code.toUpperCase())
      )
      .slice(0, 8)
      .map((item) => ({
        symbol: item.code.toUpperCase(),
        name: decodeHtmlEntities(String(item.name || item.code)),
        exchange: '投資信託',
        currency: 'JPY',
        assetType: 'fund',
      }));
    setCache(cacheKey, funds, 180000);
    return funds;
  } catch {
    return [];
  }
}

const ALLOWED_RANGES = new Map([
  ['5d', { range: '5d', interval: '60m' }],
  ['1mo', { range: '1mo', interval: '1d' }],
  ['3mo', { range: '3mo', interval: '1d' }],
  ['6mo', { range: '6mo', interval: '1d' }],
  ['1y', { range: '1y', interval: '1wk' }],
]);

async function fetchJapaneseStockName(symbol) {
  const cacheKey = `jpname:${symbol}`;
  const cached = getCache(cacheKey);
  if (cached !== null && cached !== undefined) return cached || null;

  if (!symbol || symbol.startsWith('^') || symbol.includes('=')) {
    setCache(cacheKey, '', 24 * 60 * 60 * 1000);
    return null;
  }

  try {
    const res = await fetch(`https://finance.yahoo.co.jp/quote/${encodeURIComponent(symbol)}`, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Language': 'ja,en;q=0.8',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      setCache(cacheKey, '', 60 * 60 * 1000);
      return null;
    }
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
    const rawName = title.split('【')[0]?.trim() || '';
    const cleaned = rawName
      .replace(/^[(（]株[)）]\s*/, '')
      .replace(/\s*[(（]株[)）]$/, '')
      .trim();
    if (cleaned && cleaned !== 'Yahoo!ファイナンス' && /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(cleaned)) {
      setCache(cacheKey, cleaned, 24 * 60 * 60 * 1000);
      return cleaned;
    }
  } catch {
    // Ignore transient lookup failures and fall back to Yahoo chart metadata
  }

  setCache(cacheKey, '', 60 * 60 * 1000);
  return null;
}

async function fetchYahooChart(symbol, range = '5d', interval = '1d') {
  const cacheKey = `chart:${symbol}:${range}:${interval}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const known = POPULAR_BY_SYMBOL.get(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;

  const [res, jpName] = await Promise.all([
    fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    }),
    known?.name ? Promise.resolve(null) : fetchJapaneseStockName(symbol),
  ]);

  if (!res.ok) {
    throw new Error(`Upstream quote error (${res.status}) for ${symbol}`);
  }

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error(`No market data found for ${symbol}`);
  }

  const meta = result.meta;
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quoteObj = result.indicators?.quote?.[0] || {};
  const closes = Array.isArray(quoteObj.close) ? quoteObj.close : [];

  const points = [];
  for (let i = 0; i < timestamps.length; i++) {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c)) {
      points.push({
        time: timestamps[i] * 1000,
        close: Number(c.toFixed(4)),
      });
    }
  }

  const price =
    typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
      ? meta.regularMarketPrice
      : points.length > 0
      ? points[points.length - 1].close
      : null;

  const previousClose =
    typeof meta.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
      ? meta.chartPreviousClose
      : typeof meta.previousClose === 'number' && Number.isFinite(meta.previousClose)
      ? meta.previousClose
      : null;

  let prevDayClose =
    typeof meta.previousClose === 'number' && Number.isFinite(meta.previousClose)
      ? meta.previousClose
      : previousClose;

  if (range === '5d' && interval === '1d' && points.length >= 2) {
    prevDayClose = points[points.length - 2].close;
  }

  const change =
    price !== null && prevDayClose !== null ? Number((price - prevDayClose).toFixed(4)) : 0;
  const changePercent =
    typeof meta.regularMarketChangePercent === 'number' &&
    Number.isFinite(meta.regularMarketChangePercent)
      ? Number(meta.regularMarketChangePercent.toFixed(3))
      : price !== null && prevDayClose
      ? Number((((price - prevDayClose) / prevDayClose) * 100).toFixed(3))
      : 0;

  const data = {
    symbol: meta.symbol || symbol,
    name: known?.name || jpName || meta.shortName || meta.longName || symbol,
    currency: meta.currency || known?.currency || (symbol.endsWith('.T') ? 'JPY' : 'USD'),
    exchange: known?.exchange || meta.fullExchangeName || meta.exchangeName || '',
    assetType: 'stock',
    price,
    previousClose: prevDayClose,
    change,
    changePercent,
    dayHigh: typeof meta.regularMarketDayHigh === 'number' ? meta.regularMarketDayHigh : null,
    dayLow: typeof meta.regularMarketDayLow === 'number' ? meta.regularMarketDayLow : null,
    fiftyTwoWeekHigh:
      typeof meta.fiftyTwoWeekHigh === 'number' ? meta.fiftyTwoWeekHigh : null,
    fiftyTwoWeekLow:
      typeof meta.fiftyTwoWeekLow === 'number' ? meta.fiftyTwoWeekLow : null,
    volume: typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : null,
    marketTime: typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime * 1000 : null,
    points,
  };

  setCache(cacheKey, data, range === '5d' ? 25000 : 60000);
  return data;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

async function fetchTopixQuote() {
  const cacheKey = 'index:TOPIX';
  const cached = getCache(cacheKey);
  if (cached) return cached;

  const res = await fetch('https://finance.yahoo.co.jp/quote/998405.T', {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'ja,en;q=0.8',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    throw new Error(`TOPIX fetch error (${res.status})`);
  }
  const html = await res.text();
  const values = [...html.matchAll(/StyledNumber__value_[^"]*">([0-9,.+-]+)</g)].map((m) =>
    Number(m[1].replace(/,/g, ''))
  );
  const price = Number.isFinite(values[0]) && values[0] > 0 ? values[0] : null;
  if (price === null) {
    throw new Error('TOPIX price not found');
  }
  const change = Number.isFinite(values[1]) ? values[1] : 0;
  const changePercent = Number.isFinite(values[2]) ? values[2] : 0;

  const data = { price, change, changePercent, marketTime: Date.now() };
  setCache(cacheKey, data, 60000);
  return data;
}

// Market overview: Nikkei 225, TOPIX, USD/JPY, NASDAQ, S&P 500
app.get('/api/market/overview', async (_req, res) => {
  try {
    const indices = [
      { symbol: '^N225', label: '日経平均', unit: '円' },
      { symbol: '998405.T', label: 'TOPIX', unit: 'pt' },
      { symbol: 'USDJPY=X', label: '米ドル/円', unit: '円' },
      { symbol: '^IXIC', label: 'NASDAQ', unit: 'pt' },
      { symbol: '^GSPC', label: 'S&P 500', unit: 'pt' },
    ];

    const results = await Promise.allSettled(
      indices.map(async (item) => {
        const q =
          item.symbol === '998405.T'
            ? await fetchTopixQuote()
            : await fetchYahooChart(item.symbol, '5d', '1d');
        return {
          ...item,
          price: q.price,
          change: q.change,
          changePercent: q.changePercent,
          marketTime: q.marketTime,
        };
      })
    );

    const items = results.map((r, i) =>
      r.status === 'fulfilled'
        ? r.value
        : { ...indices[i], price: null, change: 0, changePercent: 0, marketTime: null }
    );

    const usdjpyItem = items.find((i) => i.symbol === 'USDJPY=X');
    const usdJpyRate =
      usdjpyItem && typeof usdjpyItem.price === 'number' && usdjpyItem.price > 50
        ? usdjpyItem.price
        : 155;

    res.json({
      items,
      usdJpyRate,
      fetchedAt: Date.now(),
    });
  } catch {
    res.status(502).json({ error: 'マーケットデータの取得に失敗しました。' });
  }
});

// Batch quotes for portfolio & watchlist (supports both stocks/ETFs and Japanese mutual funds)
app.get('/api/stocks/quotes', async (req, res) => {
  const raw = String(req.query.symbols || '');
  const symbols = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s) => VALID_SYMBOL_RE.test(s))
    )
  ).slice(0, 35);

  if (symbols.length === 0) {
    return res.json({ quotes: {}, fetchedAt: Date.now() });
  }

  const results = await Promise.allSettled(
    symbols.map(async (sym) => {
      const data = isJapaneseFundCode(sym)
        ? await fetchJapaneseFundQuote(sym, '5d', false)
        : await fetchYahooChart(sym, '5d', '1d');
      return [
        sym,
        {
          symbol: data.symbol,
          name: data.name,
          currency: data.currency,
          exchange: data.exchange,
          assetType: data.assetType,
          price: data.price,
          previousClose: data.previousClose,
          change: data.change,
          changePercent: data.changePercent,
          volume: typeof data.volume === 'number' ? data.volume : null,
          marketTime: data.marketTime,
          sparkline: data.points.map((p) => p.close),
        },
      ];
    })
  );

  const quotes = {};
  for (const r of results) {
    if (r.status === 'fulfilled') {
      const [sym, quote] = r.value;
      quotes[sym] = quote;
    }
  }

  res.json({ quotes, fetchedAt: Date.now() });
});

// Detailed quote + chart history for a single stock or Japanese mutual fund
app.get('/api/stocks/chart/:symbol', async (req, res) => {
  const symbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!VALID_SYMBOL_RE.test(symbol)) {
    return res.status(400).json({ error: '銘柄コードの形式が正しくありません。' });
  }

  const rangeKey = String(req.query.range || '1mo');
  const validRange = ALLOWED_RANGES.has(rangeKey) ? rangeKey : '1mo';

  try {
    if (isJapaneseFundCode(symbol)) {
      const data = await fetchJapaneseFundQuote(symbol, validRange, true);
      return res.json({ ...data, range: validRange, fetchedAt: Date.now() });
    }

    const cfg = ALLOWED_RANGES.get(validRange);
    const data = await fetchYahooChart(symbol, cfg.range, cfg.interval);
    return res.json({ ...data, range: validRange, fetchedAt: Date.now() });
  } catch {
    return res.status(404).json({
      error: `「${symbol}」の価格データが見つかりませんでした。日本株は末尾に .T（例: 7203.T）、投資信託は8桁の協会コード（例: 0331418A）でお試しください。`,
    });
  }
});

// Unified search supporting Japanese mutual funds, TSE stocks, and US stocks/ETFs
app.get('/api/stocks/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const typeFilter = String(req.query.type || 'all'); // 'all' | 'stock' | 'fund'

  if (!q) {
    const baseList =
      typeFilter === 'fund'
        ? POPULAR_FUNDS
        : typeFilter === 'stock'
        ? POPULAR_STOCKS.slice(0, 10)
        : [...POPULAR_FUNDS.slice(0, 6), ...POPULAR_STOCKS.slice(0, 6)];
    return res.json({
      results: baseList.map(({ symbol, name, exchange, currency, assetType }) => ({
        symbol,
        name,
        exchange,
        currency,
        assetType,
      })),
    });
  }

  const lower = q.toLowerCase();
  const upper = q.toUpperCase();
  const seen = new Set();
  const merged = [];

  // 1. Direct 8-character Japanese mutual fund code
  if (typeFilter !== 'stock' && isJapaneseFundCode(upper)) {
    const known = POPULAR_BY_SYMBOL.get(upper);
    merged.push({
      symbol: upper,
      name: known ? known.name : `投資信託コード ${upper}`,
      exchange: '投資信託',
      currency: 'JPY',
      assetType: 'fund',
    });
    seen.add(upper);
  }

  // 2. Direct 4-digit Japanese stock code (e.g. 7203 -> 7203.T)
  if (typeFilter !== 'fund' && /^\d{4}$/.test(q)) {
    const jpSym = `${q}.T`;
    const known = POPULAR_BY_SYMBOL.get(jpSym);
    merged.push({
      symbol: jpSym,
      name: known ? known.name : `東証コード ${q}`,
      exchange: known ? known.exchange : '東証 (JPX)',
      currency: 'JPY',
      assetType: 'stock',
    });
    seen.add(jpSym);
  }

  // 3. Local verified directory matches (funds + stocks)
  const localPool =
    typeFilter === 'fund'
      ? POPULAR_FUNDS
      : typeFilter === 'stock'
      ? POPULAR_STOCKS
      : POPULAR_ALL;

  for (const item of localPool) {
    if (seen.has(item.symbol)) continue;
    const matched =
      item.symbol.toLowerCase().includes(lower) ||
      item.name.toLowerCase().includes(lower) ||
      item.enName.toLowerCase().includes(lower) ||
      item.keywords.some((kw) => kw.includes(lower) || lower.includes(kw));
    if (matched) {
      merged.push({
        symbol: item.symbol,
        name: item.name,
        exchange: item.exchange,
        currency: item.currency,
        assetType: item.assetType,
      });
      seen.add(item.symbol);
    }
  }

  // 4. Remote searches in parallel (Yahoo Finance Japan for mutual funds + Yahoo Global for stocks)
  const remoteTasks = [];
  if (typeFilter !== 'stock') {
    const remoteFundQuery = q.replace(/イデコ|いでこ|ideco/gi, '確定拠出年金').trim() || '確定拠出年金';
    remoteTasks.push(searchJapaneseFundsRemote(remoteFundQuery));
  } else {
    remoteTasks.push(Promise.resolve([]));
  }

  if (typeFilter !== 'fund') {
    remoteTasks.push(
      (async () => {
        try {
          const cacheKey = `search:${lower}`;
          let remoteQuotes = getCache(cacheKey);
          if (!remoteQuotes) {
            const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
              q
            )}&quotesCount=8&newsCount=0`;
            const resp = await fetch(searchUrl, {
              headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
              signal: AbortSignal.timeout(6000),
            });
            if (resp.ok) {
              const json = await resp.json();
              remoteQuotes = Array.isArray(json.quotes) ? json.quotes : [];
              setCache(cacheKey, remoteQuotes, 120000);
            } else {
              remoteQuotes = [];
            }
          }
          return remoteQuotes
            .filter(
              (item) =>
                item?.symbol &&
                VALID_SYMBOL_RE.test(item.symbol) &&
                (!item.quoteType ||
                  ['EQUITY', 'ETF', 'INDEX', 'MUTUALFUND'].includes(item.quoteType))
            )
            .map((item) => {
              const known = POPULAR_BY_SYMBOL.get(item.symbol);
              return {
                symbol: item.symbol,
                name: known?.name || item.shortname || item.longname || item.symbol,
                exchange: known?.exchange || item.exchDisp || item.exchange || '',
                currency: item.symbol.endsWith('.T') ? 'JPY' : known?.currency || 'USD',
                assetType: 'stock',
              };
            });
        } catch {
          return [];
        }
      })()
    );
  } else {
    remoteTasks.push(Promise.resolve([]));
  }

  const [remoteFunds, remoteStocks] = await Promise.all(remoteTasks);

  for (const item of [...remoteFunds, ...remoteStocks]) {
    if (seen.has(item.symbol)) continue;
    merged.push(item);
    seen.add(item.symbol);
  }

  res.json({ results: merged.slice(0, 12) });
});

// Serve static Vite build in production
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`KabuFolio server running at http://localhost:${port}`);
});
