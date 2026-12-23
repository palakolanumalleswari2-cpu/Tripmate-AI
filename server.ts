import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const TRIPS_FILE = path.join(DATA_DIR, 'trips.json');

const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const AVIATIONSTACK_API_KEY = process.env.AVIATIONSTACK_API_KEY || '';
const TAVILY_API_KEY = process.env.TAVILY_API_KEY || '';
const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY || '';
const PEXELS_API_KEY = process.env.PEXELS_API_KEY || '';

const CITY_TO_IATA: Record<string, string> = {
  'new york': 'JFK',
  london: 'LHR',
  paris: 'CDG',
  tokyo: 'HND',
  kyoto: 'KIX',
  osaka: 'KIX',
  rome: 'FCO',
  naples: 'NAP',
  amalfi: 'NAP',
  zurich: 'ZRH',
  zermatt: 'ZRH',
  athens: 'ATH',
  santorini: 'JTR',
  bali: 'DPS',
  ubud: 'DPS',
  agra: 'DEL',
  jaipur: 'JAI',
  delhi: 'DEL',
  'new delhi': 'DEL',
  mumbai: 'BOM',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  hyderabad: 'HYD',
  chennai: 'MAA',
  goa: 'GOI',
  varanasi: 'VNS',
  udaipur: 'UDR',
  dubai: 'DXB',
  singapore: 'SIN',
  bangkok: 'BKK',
  'los angeles': 'LAX',
  'san francisco': 'SFO',
  chicago: 'ORD',
  sydney: 'SYD',
  reykjavik: 'KEF',
  iceland: 'KEF',
  banff: 'YYC',
  calgary: 'YYC',
  venice: 'VCE',
  florence: 'FLR',
  barcelona: 'BCN',
  lisbon: 'LIS',
  prague: 'PRG',
  istanbul: 'IST',
  cairo: 'CAI',
  petra: 'AMM',
  marrakech: 'RAK',
};

const HOTEL_STOP_WORDS = new Set([
  'hotel',
  'hotels',
  'the',
  'grand',
  'boutique',
  'residence',
  'suites',
  'suite',
  'palace',
  'resort',
  'resorts',
  'inn',
  'apart',
  'aparthotel',
  'luxury',
  'casa',
  'villa',
  'lodge',
  'spa',
  'house',
  'hostel',
  'city',
  'central',
  'royal',
  'plaza',
  'park',
  'room',
  'rooms',
  'stay',
]);

const BLOCKED_BOOKING_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'tiktok.com',
  'reddit.com',
  'pinterest.com',
  'instagram.com',
  'facebook.com',
  'twitter.com',
  'x.com',
];

function resolveIata(location: string): string | null {
  const cleaned = location.trim();
  if (/^[A-Za-z]{3}$/.test(cleaned)) return cleaned.toUpperCase();
  const city = cleaned.toLowerCase().split(',')[0].trim();
  return CITY_TO_IATA[city] || null;
}

function safeMoney(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.round(value);
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
  }
  return Math.round(fallback);
}

function distinctiveHotelTokens(name: string): string[] {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !HOTEL_STOP_WORDS.has(w));
}

function isAllowedBookingUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return !BLOCKED_BOOKING_DOMAINS.some((bad) => host === bad || host.endsWith(`.${bad}`));
  } catch {
    return false;
  }
}

function ensureStore(): Record<string, any> {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(TRIPS_FILE)) fs.writeFileSync(TRIPS_FILE, JSON.stringify({}), 'utf-8');
  try {
    return JSON.parse(fs.readFileSync(TRIPS_FILE, 'utf-8')) || {};
  } catch {
    return {};
  }
}

function saveTrip(plan: any): void {
  const store = ensureStore();
  store[plan.thread_id] = plan;
  const tmp = `${TRIPS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmp, TRIPS_FILE);
}

function getAllTrips() {
  const store = ensureStore();
  return Object.values(store)
    .sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((p: any) => ({
      thread_id: p.thread_id,
      origin: p.overview?.origin || '',
      destination: p.overview?.destination || '',
      departure_date: p.overview?.departure_date || '',
      return_date: p.overview?.return_date || '',
      duration_days: p.overview?.duration_days || 1,
      travellers: p.overview?.travellers || 1,
      budget_limit: p.overview?.budget_limit || 0,
      currency: p.overview?.currency || 'USD',
      created_at: p.created_at,
      hero_image_url: p.overview?.hero_image_url || null,
    }));
}

interface RawImageCandidate {
  url: string;
  description: string;
  source: string;
}

interface ResolvedPhotoResult {
  url: string | null;
  urls: string[];
  source: string;
  pageUrl: string | null;
}

const WIKI_USER_AGENT = 'TripMateAI/2.0 (https://tripmate.ai; travel-itinerary-planner)';
const BLOCKED_IMAGE_PATTERNS = [
  '.svg',
  '.gif',
  '.pdf',
  '.tif',
  '.tiff',
  '/wikipedia/en/',
  'poster',
  'portrait',
  'headshot',
  'selfie',
  'film_',
  'movie',
  'album_cover',
  'book_cover',
  'flag_of',
  'coat_of_arms',
  'seal_of',
  'emblem',
  'logo',
  'icon',
  'favicon',
  'avatar',
  'sprite',
  'locator',
  'map_of',
  'blank_map',
  'district_map',
  'location_map',
  'shutterstock',
  'istockphoto',
  'gettyimages',
  'dreamstime',
  '123rf.com',
  'vecteezy',
  'alamy.com',
  'depositphotos',
  'youtube.com',
  'youtu.be',
  'ytimg.com',
  'tiktok.com',
  'facebook.com',
  'fbcdn.net',
  'lookaside.fbsbx',
  'instagram.com',
  'pinterest.',
  'pinimg.com',
];

const BAD_WIKI_TITLE_REGEX =
  /\((film|movie|album|song|single|novel|tv series|television|video game|comic|magazine|franchise)\)|\b(poster|soundtrack|discography|filmography|list of)\b/i;

function isUsablePhotoUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:')) return false;
  return !BLOCKED_IMAGE_PATTERNS.some((bad) => lower.includes(bad));
}

function upgradeWikiThumbUrl(rawUrl: string): string {
  // Replace tiny Wikimedia thumb widths (e.g. /320px-, /330px-) with crisp 960px
  return rawUrl.replace(/\/(\d{2,3})px-/, (_m, w) => {
    const width = Number(w);
    return width < 800 ? '/960px-' : `/${w}px-`;
  });
}

function isTravelRelevantWikiTitle(title: string): boolean {
  if (!title) return false;
  return !BAD_WIKI_TITLE_REGEX.test(title);
}

const photoCache = new Map<string, { expires: number; value: ResolvedPhotoResult }>();
const tavilyImgCache = new Map<string, { expires: number; value: RawImageCandidate[] }>();
const PHOTO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Polite Wikimedia concurrency limiter (max 2 in-flight, 120ms spacing) to prevent HTTP 429 bursts
let wikiInFlight = 0;
let wikiLastStart = 0;
const wikiWaiters: (() => void)[] = [];

async function runWithWikiThrottle<T>(fn: () => Promise<T>): Promise<T> {
  if (wikiInFlight >= 2) {
    await new Promise<void>((resolve) => wikiWaiters.push(resolve));
  }
  wikiInFlight++;
  const now = Date.now();
  const wait = Math.max(0, 120 - (now - wikiLastStart));
  wikiLastStart = now + wait;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  try {
    return await fn();
  } finally {
    wikiInFlight--;
    const next = wikiWaiters.shift();
    if (next) next();
  }
}

async function queryWikipediaSummary(title: string): Promise<{ url: string | null; pageUrl: string | null }> {
  return runWithWikiThrottle(async () => {
    try {
      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        title.replace(/ /g, '_')
      )}`;
      const sumRes = await fetch(summaryUrl, {
        headers: { 'User-Agent': WIKI_USER_AGENT },
        signal: AbortSignal.timeout(5000),
      });
      if (!sumRes.ok) return { url: null, pageUrl: null };
      const sumJson: any = await sumRes.json();
      const desc = `${sumJson?.description || ''} ${sumJson?.extract || ''}`.slice(0, 220);
      if (
        /\b(is a \d{4} (indian |american |british )?film|is a movie|is an album|is a song|politician|actor|actress|singer|cricketer|footballer|businessman|author|novelist|member of parliament|chief minister|born \d{1,2}\s+[a-z]+\s+\d{4})\b/i.test(
          desc
        )
      ) {
        return { url: null, pageUrl: null };
      }
      const rawThumb: string | null =
        sumJson?.thumbnail?.source || sumJson?.originalimage?.source || null;
      const pageUrl: string | null = sumJson?.content_urls?.desktop?.page || null;
      if (!rawThumb || !isUsablePhotoUrl(rawThumb)) {
        return { url: null, pageUrl };
      }
      const upgraded = rawThumb.includes('wikimedia.org') ? upgradeWikiThumbUrl(rawThumb) : rawThumb;
      return { url: upgraded, pageUrl };
    } catch {
      return { url: null, pageUrl: null };
    }
  });
}

async function queryCommonsFilePhotos(
  query: string,
  mustMatchTokens: string[] = [],
  limit = 4
): Promise<RawImageCandidate[]> {
  return runWithWikiThrottle(async () => {
    try {
      const clean = query.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return [];
      const url =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
        `&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=${Math.min(8, limit + 4)}` +
        `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json`;
      const res = await fetch(url, {
        headers: { 'User-Agent': WIKI_USER_AGENT },
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return [];
      const json: any = await res.json();
      const pages: any[] = Object.values(json?.query?.pages || {});
      const results: RawImageCandidate[] = [];
      for (const page of pages) {
        const title = String(page?.title || '');
        const lowerTitle = title.toLowerCase();
        if (mustMatchTokens.length > 0 && !mustMatchTokens.every((t) => lowerTitle.includes(t))) {
          continue;
        }
        const info = page?.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime || '').toLowerCase();
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) continue;
        const width = Number(info.thumbwidth || info.width || 0);
        const height = Number(info.thumbheight || info.height || 0);
        if (width < 400 || (height > 0 && width / height < 0.75)) continue;
        const imgUrl = String(info.thumburl || info.url || '');
        if (!isUsablePhotoUrl(imgUrl)) continue;
        results.push({
          url: imgUrl,
          description: title.replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
          source: 'Wikimedia Commons',
        });
        if (results.length >= limit) break;
      }
      return results;
    } catch {
      return [];
    }
  });
}

async function fetchTavilyImageCandidates(
  query: string,
  maxResults = 4
): Promise<RawImageCandidate[]> {
  if (!TAVILY_API_KEY) return [];
  const cacheKey = query.toLowerCase().trim();
  const hit = tavilyImgCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value;

  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: TAVILY_API_KEY,
        query,
        search_depth: 'basic',
        include_images: true,
        include_image_descriptions: true,
        max_results: maxResults,
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    const json: any = await res.json();
    const rawImages: any[] = Array.isArray(json.images) ? json.images : [];
    const candidates: RawImageCandidate[] = rawImages
      .map((item) => {
        if (typeof item === 'string') {
          return { url: item.trim(), description: '', source: 'Tavily Image Search' };
        }
        return {
          url: String(item?.url || '').trim(),
          description: String(item?.description || '').trim(),
          source: 'Tavily Image Search',
        };
      })
      .filter((c) => isUsablePhotoUrl(c.url));
    tavilyImgCache.set(cacheKey, { expires: Date.now() + PHOTO_CACHE_TTL_MS, value: candidates });
    if (tavilyImgCache.size > 400) {
      const oldest = tavilyImgCache.keys().next().value;
      if (oldest) tavilyImgCache.delete(oldest);
    }
    return candidates;
  } catch {
    return [];
  }
}

async function fetchUnsplashPhotos(query: string, count = 2): Promise<RawImageCandidate[]> {
  if (!UNSPLASH_ACCESS_KEY) return [];
  try {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${count}&orientation=landscape`,
      {
        headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
    const json: any = await res.json();
    return (json?.results || [])
      .map((p: any) => ({
        url: String(p?.urls?.regular || p?.urls?.small || ''),
        description: String(p?.alt_description || p?.description || ''),
        source: 'Unsplash',
      }))
      .filter((c: RawImageCandidate) => isUsablePhotoUrl(c.url));
  } catch {
    return [];
  }
}

async function fetchPexelsPhotos(query: string, count = 2): Promise<RawImageCandidate[]> {
  if (!PEXELS_API_KEY) return [];
  try {
    const res = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${count}&orientation=landscape`,
      {
        headers: { Authorization: PEXELS_API_KEY },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
    const json: any = await res.json();
    return (json?.photos || [])
      .map((p: any) => ({
        url: String(p?.src?.large || p?.src?.medium || ''),
        description: String(p?.alt || ''),
        source: 'Pexels',
      }))
      .filter((c: RawImageCandidate) => isUsablePhotoUrl(c.url));
  } catch {
    return [];
  }
}

async function lookupWikipediaPhoto(
  queries: string[],
  mustMatchTokens: string[] = []
): Promise<ResolvedPhotoResult> {
  const cacheKey = `${queries.join('|').toLowerCase()}::${mustMatchTokens.join(',')}`;
  const cached = photoCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value;

  const candidateUrls: string[] = [];
  let primarySource = '';
  let primaryPageUrl: string | null = null;

  for (const rawQuery of queries) {
    const query = rawQuery.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!query) continue;

    try {
      const hits: any[] = await runWithWikiThrottle(async () => {
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          query
        )}&srlimit=4&format=json&origin=*`;
        const searchRes = await fetch(searchUrl, {
          headers: { 'User-Agent': WIKI_USER_AGENT },
          signal: AbortSignal.timeout(5000),
        });
        if (!searchRes.ok) return [];
        const searchJson: any = await searchRes.json();
        return searchJson?.query?.search || [];
      });

      for (const hit of hits) {
        const title = String(hit.title || '');
        if (!isTravelRelevantWikiTitle(title)) continue;
        if (mustMatchTokens.length > 0) {
          const lowerTitle = title.toLowerCase();
          if (!mustMatchTokens.every((t) => lowerTitle.includes(t))) continue;
        }
        const sum = await queryWikipediaSummary(title);
        if (sum.url && !candidateUrls.includes(sum.url)) {
          candidateUrls.push(sum.url);
          if (!primarySource) primarySource = 'Wikimedia Commons / Wikipedia';
          if (!primaryPageUrl && sum.pageUrl) primaryPageUrl = sum.pageUrl;
          if (candidateUrls.length >= 2) break;
        }
      }
      if (candidateUrls.length >= 1) break;
    } catch {
      continue;
    }
  }

  // Fallback to Wikimedia Commons file search when Wikipedia summary lacks a usable photo
  if (candidateUrls.length === 0 && queries[0]) {
    const commonsHits = await queryCommonsFilePhotos(queries[0], mustMatchTokens, 3);
    for (const c of commonsHits) {
      if (!candidateUrls.includes(c.url)) {
        candidateUrls.push(c.url);
        if (!primarySource) primarySource = c.source;
      }
    }
  }

  const resolved: ResolvedPhotoResult = {
    url: candidateUrls[0] || null,
    urls: candidateUrls,
    source: primarySource,
    pageUrl: primaryPageUrl,
  };
  photoCache.set(cacheKey, { expires: Date.now() + PHOTO_CACHE_TTL_MS, value: resolved });
  if (photoCache.size > 500) {
    const oldest = photoCache.keys().next().value;
    if (oldest) photoCache.delete(oldest);
  }
  return resolved;
}

async function resolvePlacePhotos(
  name: string,
  cityOnly: string,
  kind: 'historical' | 'natural',
  usedUrls?: Set<string>
): Promise<ResolvedPhotoResult> {
  const wiki = await lookupWikipediaPhoto([`${name} ${cityOnly}`, name]);
  const urls = wiki.urls.filter((u) => !usedUrls || !usedUrls.has(u));
  let source = urls.length > 0 ? wiki.source : '';

  // Fall back to Wikimedia Commons file search directly if Wikipedia reused a parent-city photo
  if (urls.length === 0) {
    const commonsHits = await queryCommonsFilePhotos(`${name} ${cityOnly}`, [], 3);
    for (const c of commonsHits) {
      if (!urls.includes(c.url) && (!usedUrls || !usedUrls.has(c.url))) {
        urls.push(c.url);
        if (!source) source = c.source;
      }
    }
  }

  // Fall back to Tavily Image Search for specific landmarks/waterfalls/beaches
  if (urls.length === 0) {
    const q =
      kind === 'historical'
        ? `${name} ${cityOnly} landmark monument architecture photo`
        : `${name} ${cityOnly} scenic nature landscape photo`;
    const tavily = await fetchTavilyImageCandidates(q, 3);
    for (const c of tavily.slice(0, 3)) {
      if (!urls.includes(c.url) && (!usedUrls || !usedUrls.has(c.url))) {
        urls.push(c.url);
        if (!source) source = c.source;
      }
    }
  }

  if (urls.length === 0 && UNSPLASH_ACCESS_KEY) {
    const unsplash = await fetchUnsplashPhotos(`${name} ${cityOnly}`, 2);
    for (const c of unsplash) {
      if (!urls.includes(c.url) && (!usedUrls || !usedUrls.has(c.url))) {
        urls.push(c.url);
        if (!source) source = c.source;
      }
    }
  }

  if (urls.length === 0 && PEXELS_API_KEY) {
    const pexels = await fetchPexelsPhotos(`${name} ${cityOnly}`, 2);
    for (const c of pexels) {
      if (!urls.includes(c.url) && (!usedUrls || !usedUrls.has(c.url))) {
        urls.push(c.url);
        if (!source) source = c.source;
      }
    }
  }

  // Last resort: keep original wiki URL if nothing unique was available
  if (urls.length === 0 && wiki.urls.length > 0) {
    urls.push(...wiki.urls);
    source = wiki.source;
  }

  if (usedUrls && urls[0]) {
    usedUrls.add(urls[0]);
  }

  return {
    url: urls[0] || null,
    urls,
    source,
    pageUrl: wiki.pageUrl,
  };
}

function classifyHotelPhotoLabel(url: string, description: string): string {
  const text = `${url} ${description}`.toLowerCase();
  if (/\b(pool|swimming|infinity|jacuzzi|spa|terrace|rooftop|garden|courtyard)\b/.test(text)) {
    return 'Pool & Facilities';
  }
  if (/\b(room|suite|bed|bedroom|interior|deluxe|bath|bathroom|balcony)\b/.test(text)) {
    return 'Room';
  }
  if (/\b(exterior|facade|building|entrance|front|view|night|hotel)\b/.test(text)) {
    return 'Exterior';
  }
  return 'Property Photo';
}

function hotelImageRelevanceScore(
  candidate: RawImageCandidate,
  tokens: string[],
  cityLower: string
): number {
  const hay = `${candidate.url} ${candidate.description}`.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (hay.includes(tok)) score += 3;
  }
  if (cityLower && hay.includes(cityLower)) score += 1;
  if (/\b(booking|bstatic|expedia|agoda|tripadvisor|hilton|marriott|hyatt|tajhotels|oberoi|ihg|accor|fourseasons|ritzcarlton|official|hotel)\b/.test(hay)) {
    score += 2;
  }
  if (/\b(exterior|facade|room|suite|pool)\b/.test(hay)) score += 1;
  return score;
}

function safeBookingSearchUrl(hotelName: string, destination: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${hotelName} ${destination} official hotel site`)}`;
}

function safePlaceSearchUrl(placeName: string, destination: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${placeName} ${destination} visitor guide tickets`)}`;
}

// AGENT 1: Flight Research Agent (AviationStack)
async function runFlightResearchAgent(origin: string, destination: string) {
  if (!AVIATIONSTACK_API_KEY) {
    return {
      status: 'unavailable' as const,
      summary:
        'Live flight schedules are not available right now for this route. No flight numbers or ticket prices have been fabricated—use the estimated flight budget below while comparing live airline fares.',
      flights: [],
      notes: [
        'Flight schedules require a connected AviationStack live feed.',
        'Estimated airfare is accounted for inside the Budget Breakdown section.',
      ],
    };
  }

  try {
    const params = new URLSearchParams({
      access_key: AVIATIONSTACK_API_KEY,
      limit: '6',
    });
    const dep = resolveIata(origin);
    const arr = resolveIata(destination);
    if (dep) params.set('dep_iata', dep);
    if (arr) params.set('arr_iata', arr);

    const res = await fetch(`http://api.aviationstack.com/v1/flights?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`AviationStack HTTP ${res.status}`);
    const json: any = await res.json();
    if (json.error) throw new Error(json.error.message || 'AviationStack API error');

    const flights = (json.data || []).slice(0, 6).map((item: any) => ({
      airline: item.airline?.name || 'Airline information unavailable',
      flight_number: item.flight?.iata || item.flight?.number || 'N/A',
      departure_airport: item.departure?.airport || item.departure?.iata || origin,
      arrival_airport: item.arrival?.airport || item.arrival?.iata || destination,
      departure_time: item.departure?.scheduled || 'Schedule not published',
      arrival_time: item.arrival?.scheduled || 'Schedule not published',
      status: item.flight_status || 'scheduled',
      source_url: 'https://aviationstack.com/',
      data_source: 'verified_live' as const,
    }));

    return {
      status: flights.length ? ('verified_live' as const) : ('unavailable' as const),
      summary: flights.length
        ? `Found ${flights.length} live schedule record(s) between ${origin} and ${destination} via AviationStack.`
        : `No live matching flight schedules were returned right now for ${origin} to ${destination}.`,
      flights,
      notes: [
        'Live schedules are provided by AviationStack and do not include live ticket fare quotes.',
        'Confirm final baggage allowances and departure terminals directly with the airline.',
      ],
    };
  } catch {
    return {
      status: 'unavailable' as const,
      summary: 'Live flight lookup is temporarily unavailable. Check airlines directly for current schedules and fares.',
      flights: [],
      notes: ['No fabricated flight schedules are shown.'],
    };
  }
}

// AGENT 2: Hotel Research Agent (Tavily Search API)
async function runHotelResearchAgent(
  destination: string,
  budget: number,
  durationDays: number,
  preferences: string,
  currency: string
) {
  const nights = Math.max(1, durationDays - 1);
  const nightlyTarget = Math.max(45, Math.round((budget * 0.34) / nights));

  if (!TAVILY_API_KEY) {
    return {
      liveHotels: [],
      liveImages: [] as RawImageCandidate[],
      nightlyTarget,
      nights,
      usedTavily: false,
    };
  }

  try {
    const query = `best hotels in ${destination} booking official site near attractions ${currency} ${nightlyTarget} ${preferences}`;
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: TAVILY_API_KEY,
        query,
        search_depth: 'advanced',
        include_images: true,
        include_image_descriptions: true,
        max_results: 6,
      }),
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
    const json: any = await res.json();
    const liveHotels = (json.results || [])
      .filter((item: any) => item.url && isAllowedBookingUrl(String(item.url)))
      .slice(0, 6)
      .map((item: any) => ({
        title: String(item.title || ''),
        url: String(item.url || ''),
        content: String(item.content || '').slice(0, 320),
      }));
    const liveImages: RawImageCandidate[] = Array.isArray(json.images)
      ? json.images
          .map((item: any) =>
            typeof item === 'string'
              ? { url: item.trim(), description: '', source: 'Tavily Image Search' }
              : {
                  url: String(item?.url || '').trim(),
                  description: String(item?.description || '').trim(),
                  source: 'Tavily Image Search',
                }
          )
          .filter((c: RawImageCandidate) => isUsablePhotoUrl(c.url))
      : [];
    return { liveHotels, liveImages, nightlyTarget, nights, usedTavily: liveHotels.length > 0 };
  } catch {
    return {
      liveHotels: [],
      liveImages: [] as RawImageCandidate[],
      nightlyTarget,
      nights,
      usedTavily: false,
    };
  }
}

async function fetchHotelPhotoGallery(
  hotelName: string,
  cityOnly: string,
  broadTavilyImages: RawImageCandidate[],
  wikiPhoto: ResolvedPhotoResult,
  usedUrls: Set<string>
): Promise<{
  image_url: string | null;
  image_urls: string[];
  gallery: { url: string; label: string; source: string }[];
  image_source: string;
  image_is_placeholder: boolean;
}> {
  const tokens = distinctiveHotelTokens(hotelName);
  const cityLower = cityOnly.toLowerCase();
  const candidates: (RawImageCandidate & { score: number })[] = [];

  for (const url of wikiPhoto.urls) {
    if (!usedUrls.has(url)) {
      candidates.push({
        url,
        description: `${hotelName} exterior`,
        source: wikiPhoto.source || 'Wikimedia Commons',
        score: 10,
      });
    }
  }

  // Match any images returned from the initial broad Tavily hotel query
  if (tokens.length > 0) {
    for (const img of broadTavilyImages) {
      if (usedUrls.has(img.url)) continue;
      const hay = `${img.url} ${img.description}`.toLowerCase();
      if (tokens.every((t) => hay.includes(t))) {
        candidates.push({
          ...img,
          score: hotelImageRelevanceScore(img, tokens, cityLower) + 2,
        });
      }
    }
  }

  // Run a focused per-hotel Tavily Image Search to get real exterior, room, and pool photos
  if (candidates.length < 3 && TAVILY_API_KEY) {
    const dedicated = await fetchTavilyImageCandidates(
      `${hotelName} ${cityOnly} hotel exterior room pool`,
      4
    );
    for (const img of dedicated) {
      if (usedUrls.has(img.url)) continue;
      const hay = `${img.url} ${img.description}`.toLowerCase();
      const matchedTokens = tokens.filter((t) => hay.includes(t)).length;
      const score = hotelImageRelevanceScore(img, tokens, cityLower);
      // Accept if it references at least one distinctive hotel token, or is clearly a photo from a hotel/booking domain for this hotel search
      if (
        matchedTokens >= 1 ||
        tokens.length === 0 ||
        (dedicated.length > 0 &&
          /\b(booking|bstatic|expedia|agoda|tripadvisor|hotels\.com|makemytrip|goibibo|trivago|hotel|resort|room|pool|exterior)\b/.test(
            hay
          ))
      ) {
        candidates.push({ ...img, score: matchedTokens >= 1 ? score + 3 : score });
      }
    }
  }

  // Deduplicate and rank by relevance score
  const seenLocal = new Set<string>();
  const sorted = candidates
    .filter((c) => {
      if (seenLocal.has(c.url) || usedUrls.has(c.url)) return false;
      seenLocal.add(c.url);
      return true;
    })
    .sort((a, b) => b.score - a.score);

  const gallery: { url: string; label: string; source: string }[] = [];
  const usedLabels = new Set<string>();
  for (const item of sorted) {
    if (gallery.length >= 4) break;
    let label = classifyHotelPhotoLabel(item.url, item.description);
    if (usedLabels.has(label) && gallery.length > 0) {
      label = gallery.length === 1 ? 'Room & Interior' : gallery.length === 2 ? 'Facilities' : 'Gallery';
    }
    usedLabels.add(label);
    gallery.push({ url: item.url, label, source: item.source });
  }

  if (gallery.length > 0) {
    usedUrls.add(gallery[0].url);
    return {
      image_url: gallery[0].url,
      image_urls: gallery.map((g) => g.url),
      gallery,
      image_source: gallery[0].source,
      image_is_placeholder: false,
    };
  }

  return {
    image_url: null,
    image_urls: [],
    gallery: [],
    image_source: '',
    image_is_placeholder: true,
  };
}

function buildDateLabel(departureDate: string, dayOffset: number): string {
  const base = new Date(`${departureDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return `Day ${dayOffset + 1}`;
  base.setUTCDate(base.getUTCDate() + dayOffset);
  return base.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function extractJsonObject(raw: string): any {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first !== -1 && last > first) {
    cleaned = cleaned.slice(first, last + 1);
  }
  return JSON.parse(cleaned);
}

let cachedGroqModels: { expires: number; models: string[] } | null = null;
const NON_CHAT_GROQ_MODEL_RE = /(whisper|tts|guard|embed|playai|orpheus|safeguard|prompt-guard|compound)/i;

function scoreGroqChatModel(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes('gpt-oss-120b')) return 100;
  if (lower.includes('llama-4-maverick')) return 95;
  if (lower.includes('llama-4-scout')) return 90;
  if (lower.includes('qwen')) return 85;
  if (lower.includes('llama-3.3-70b')) return 80;
  if (lower.includes('gpt-oss-20b')) return 75;
  if (lower.includes('llama-3.1-8b')) return 60;
  return 50;
}

async function getGroqModelCandidates(): Promise<string[]> {
  if (!GROQ_API_KEY) return [];
  if (cachedGroqModels && cachedGroqModels.expires > Date.now()) {
    return cachedGroqModels.models;
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const json: any = await res.json();
      const ids: string[] = (Array.isArray(json?.data) ? json.data : [])
        .filter((m: any) => m?.id && m?.active !== false && !NON_CHAT_GROQ_MODEL_RE.test(String(m.id)))
        .map((m: any) => String(m.id));

      const preferred = ids.includes(GROQ_MODEL) ? [GROQ_MODEL] : [];
      const others = ids
        .filter((id) => id !== GROQ_MODEL)
        .sort((a, b) => scoreGroqChatModel(b) - scoreGroqChatModel(a));
      const candidates = Array.from(new Set([...preferred, ...others])).slice(0, 3);
      if (candidates.length > 0) {
        cachedGroqModels = { expires: Date.now() + 60 * 60 * 1000, models: candidates };
        return candidates;
      }
    }
  } catch {
    // Ignore discovery failure and fall back to configured GROQ_MODEL only
  }

  const fallback = GROQ_MODEL ? [GROQ_MODEL] : [];
  cachedGroqModels = { expires: Date.now() + 5 * 60 * 1000, models: fallback };
  return fallback;
}

// AGENT 3: Deep Travel Generation Agent (Groq if configured, else Gemini Interactions API)
async function runDeepTravelGenerationAgent(
  reqPayload: any,
  nightlyTarget: number,
  nights: number,
  tavilyHotelContext: { title: string; url: string; content: string }[]
) {
  const interestText =
    reqPayload.interests && reqPayload.interests.length > 0
      ? reqPayload.interests.join(', ')
      : reqPayload.preferences || 'History, Nature, Local Food';

  const tavilySection =
    tavilyHotelContext.length > 0
      ? `\nHotel web research (Tavily):\n${tavilyHotelContext
          .slice(0, 4)
          .map((h, i) => `${i + 1}. ${h.title} (${h.url}): ${String(h.content || '').slice(0, 220)}`)
          .join('\n')}`
      : '';

  const exactShapeExample = `{
  "summary": "2-3 warm sentences describing this exact trip.",
    "historical_places": [
      {
        "name": "Exact real landmark name",
        "category": "Monument / Temple / Museum / Heritage Site",
        "location": "Specific neighborhood/address",
        "description": "Engaging description like a human travel guide",
        "historical_background": "Accurate historical context",
        "why_famous": "What makes it iconic",
        "visitor_experience": "What visitors actually see and do",
        "best_time_to_visit": "Best time of day/season",
        "visit_duration": "e.g. 2 hours",
        "entry_fee_info": "Verify current fee on official site"
      }
    ],
    "natural_places": [
      {
        "name": "Exact real scenic place name",
        "category": "Lake / Waterfall / Park / Beach / Viewpoint",
        "location": "Specific area",
        "description": "Engaging description",
        "historical_background": "Origin or context",
        "why_famous": "What makes it special",
        "visitor_experience": "What visitors see and do",
        "best_time_to_visit": "Best time",
        "visit_duration": "e.g. 2 hours",
        "entry_fee_info": "Verify current fee locally"
      }
    ],
    "hotels": [
      {
        "name": "Exact real hotel name in destination (REQUIRED, never empty)",
        "category": "e.g. 4-star boutique hotel",
        "location": "Neighborhood",
        "address": "Street address if known",
        "description": "Helpful description",
        "room_info": "Typical room style (note verify availability)",
        "estimated_nightly_amount": ${nightlyTarget},
        "amenities": ["Free Wi-Fi", "Breakfast", "Air conditioning"],
        "distance_to_attractions": "e.g. 10-minute walk to historic center"
      }
    ],
  "itinerary": [
    {
      "day_number": 1,
      "theme": "Concise engaging day theme",
      "travel_note": "Realistic transit & pacing tip",
      "estimated_day_cost": 180,
      "activities": [
        {
          "order": 1,
          "time_of_day": "Morning",
          "place_name": "Exact attraction name (MUST be non-empty)",
          "description": "Natural engaging description of the stop",
          "location": "Neighborhood",
          "duration": "1.5 hours",
          "estimated_expense": "Est. ${reqPayload.currency} 25"
        }
      ],
      "recommended_restaurants": [
        {
          "name": "Real local restaurant or market",
          "cuisine": "Cuisine type",
          "area": "Neighborhood",
          "note": "What to order / why visit",
          "price_tier": "$$"
        }
      ]
    }
  ],
  "budget_breakdown": {
    "flights": 700,
    "accommodation": ${nightlyTarget * nights},
    "food": 400,
    "local_transportation": 180,
    "attraction_tickets": 200,
    "other": 140,
    "budget_tips": ["Tip 1", "Tip 2", "Tip 3"]
  },
  "final_recommendations": {
    "travel_tips": ["..."],
    "important_considerations": ["..."],
    "destination_recommendations": ["..."],
    "budget_suggestions": ["..."]
  }
}`;

  const coreTripBrief = `
Trip brief:
- Origin: ${reqPayload.origin}
- Destination: ${reqPayload.destination}
- Dates: ${reqPayload.departure_date} to ${reqPayload.return_date} (${reqPayload.duration_days} days / ${nights} nights)
- Travellers: ${reqPayload.travellers}
- Total Budget: ${reqPayload.currency} ${reqPayload.budget}
- Preferences: ${reqPayload.preferences || 'Balanced exploration'}
- Interests: ${interestText}
- Special Requirements: ${reqPayload.special_requirements || 'None'}
- Personal Notes: ${reqPayload.natural_language_request || 'None'}`.trim();

  const baseTripBrief = tavilySection ? `${coreTripBrief}\n${tavilySection}` : coreTripBrief;

  const placesShapeExample = `{
  "summary": "2-3 warm sentences describing this exact trip.",
  "historical_places": [
    {
      "name": "Exact real landmark name",
      "category": "Monument / Temple / Museum / Heritage Site",
      "location": "Specific neighborhood/address",
      "description": "Engaging description like a human travel guide",
      "historical_background": "Accurate historical context",
      "why_famous": "What makes it iconic",
      "visitor_experience": "What visitors actually see and do",
      "best_time_to_visit": "Best time of day/season",
      "visit_duration": "e.g. 2 hours",
      "entry_fee_info": "Verify current fee on official site"
    }
  ],
  "natural_places": [
    {
      "name": "Exact real scenic place name",
      "category": "Lake / Waterfall / Park / Beach / Viewpoint",
      "location": "Specific area",
      "description": "Engaging description",
      "historical_background": "Origin or context",
      "why_famous": "What makes it special",
      "visitor_experience": "What visitors see and do",
      "best_time_to_visit": "Best time",
      "visit_duration": "e.g. 2 hours",
      "entry_fee_info": "Verify current fee locally"
    }
  ],
  "hotels": [
    {
      "name": "Exact real hotel name in destination (REQUIRED, never empty)",
      "category": "e.g. 4-star boutique hotel",
      "location": "Neighborhood",
      "address": "Street address if known",
      "description": "Helpful description",
      "room_info": "Typical room style (note verify availability)",
      "estimated_nightly_amount": ${nightlyTarget},
      "amenities": ["Free Wi-Fi", "Breakfast", "Air conditioning"],
      "distance_to_attractions": "e.g. 10-minute walk to historic center"
    }
  ]
}`;

  const itineraryShapeExample = `{
  "itinerary": [
    {
      "day_number": 1,
      "theme": "Concise engaging day theme",
      "travel_note": "Realistic transit & pacing tip",
      "estimated_day_cost": 180,
      "activities": [
        {
          "order": 1,
          "time_of_day": "Morning",
          "place_name": "Exact attraction name (MUST be non-empty)",
          "description": "Natural engaging description of the stop",
          "location": "Neighborhood",
          "duration": "1.5 hours",
          "estimated_expense": "Est. ${reqPayload.currency} 25"
        }
      ],
      "recommended_restaurants": [
        {
          "name": "Real local restaurant or market",
          "cuisine": "Cuisine type",
          "area": "Neighborhood",
          "note": "What to order / why visit",
          "price_tier": "$$"
        }
      ]
    }
  ],
  "budget_breakdown": {
    "flights": 700,
    "accommodation": ${nightlyTarget * nights},
    "food": 400,
    "local_transportation": 180,
    "attraction_tickets": 200,
    "other": 140,
    "budget_tips": ["Tip 1", "Tip 2", "Tip 3"]
  },
  "final_recommendations": {
    "travel_tips": ["..."],
    "important_considerations": ["..."],
    "destination_recommendations": ["..."],
    "budget_suggestions": ["..."]
  }
}`;

  const placesPrompt = `
You are an experienced, warm, deeply knowledgeable human travel guide writing destination highlights and stay suggestions for TripMate AI.

${baseTripBrief}

RULES:
1. Return ONLY a single valid JSON object matching this EXACT key structure and numeric types:
${placesShapeExample}
2. Include 3 to 4 REAL historical_places and 3 to 4 REAL natural_places in ${reqPayload.destination}.
3. Include 3 to 4 REAL hotels located in ${reqPayload.destination}. Do not invent guest review scores or confirmed room availability.
4. Keep every field concise, accurate, and vividly written (1-2 sentences per descriptive field).
`.trim();

  const buildItineraryPrompt = (conciseMode = false) => `
You are an experienced, warm, deeply knowledgeable human travel guide writing a day-by-day itinerary and budget plan for TripMate AI.

${coreTripBrief}

RULES:
1. Return ONLY a single valid JSON object matching this EXACT key structure and numeric types (all budget values MUST be plain numbers, never strings with currency symbols):
${itineraryShapeExample}
2. Build EXACTLY ${reqPayload.duration_days} items in "itinerary" (day_number 1 through ${reqPayload.duration_days}). Do NOT omit or merge any days.
3. Every day MUST have ${conciseMode ? '4' : '4 to 5'} objects in "activities" covering "Morning", "Afternoon", and "Evening", each with a NON-EMPTY "place_name", realistic "duration", and "estimated_expense".
4. Every day MUST have 2 real local spots in "recommended_restaurants".
5. Do NOT repeat the same attraction across multiple days unnecessarily. Day ${reqPayload.duration_days} should include local shopping/souvenirs and return journey prep.
6. Keep "budget_breakdown" numbers realistic so their sum is close to ${reqPayload.currency} ${reqPayload.budget}.
${conciseMode ? '7. Keep activity descriptions tight (1 short sentence each) so the full JSON fits comfortably.' : ''}
`.trim();

  const parseRetryDelayMs = (res: globalThis.Response, bodyText: string): number => {
    const headerVal = res.headers.get('retry-after');
    if (headerVal) {
      const secs = Number(headerVal);
      if (Number.isFinite(secs) && secs >= 0) return Math.ceil(secs * 1000) + 250;
    }
    const match = bodyText.match(/try again in\s+([\d.]+)\s*(ms|s)/i);
    if (match) {
      const num = Number(match[1]);
      if (Number.isFinite(num) && num >= 0) {
        return match[2].toLowerCase() === 'ms' ? Math.ceil(num) + 200 : Math.ceil(num * 1000) + 250;
      }
    }
    return 0;
  };

  const groqModelCandidates = await getGroqModelCandidates();

  const callGroqJson = async (
    systemContent: string,
    userContent: string,
    maxTokens: number,
    models: string[]
  ): Promise<{ data: any; model: string }> => {
    let lastError: Error | null = null;
    for (const model of models) {
      const isGptOss = model.toLowerCase().includes('gpt-oss');
      for (let attempt = 0; attempt < 2; attempt++) {
        const body: Record<string, any> = {
          model,
          response_format: { type: 'json_object' },
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemContent },
            { role: 'user', content: userContent },
          ],
          temperature: 0.3,
        };
        if (isGptOss) {
          body.reasoning_effort = 'low';
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${GROQ_API_KEY}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45000),
        });

        if (res.ok) {
          const json: any = await res.json();
          const choice = json.choices?.[0];
          if (choice?.finish_reason === 'length') {
            lastError = new Error(`Groq (${model}) hit token limit before finishing JSON.`);
            break;
          }
          return { data: extractJsonObject(choice?.message?.content || '{}'), model };
        }

        const errText = await res.text().catch(() => '');
        const msg = `Groq HTTP ${res.status} (${model})${errText ? `: ${errText.slice(0, 160)}` : ''}`;
        lastError = new Error(msg);

        if (res.status === 429 && attempt === 0) {
          const waitMs = parseRetryDelayMs(res, errText);
          if (waitMs > 0 && waitMs <= 6000) {
            await new Promise((resolve) => setTimeout(resolve, waitMs));
            continue;
          }
        }
        // On 429 with long wait or unsupported model, move to next candidate model
        if (res.status === 429 || res.status === 404 || res.status === 400) {
          break;
        }
        throw lastError;
      }
    }
    throw lastError || new Error('Groq request failed.');
  };

  if (GROQ_API_KEY && groqModelCandidates.length > 0) {
    const groqSystem =
      'You are an expert travel planner for TripMate AI. Output strictly valid JSON following the exact field names and numeric types provided in the user prompt.';
    const isPlacesComplete = (p: any) =>
      Array.isArray(p?.historical_places) &&
      p.historical_places.length > 0 &&
      Array.isArray(p?.hotels) &&
      p.hotels.length > 0;
    const isItineraryComplete = (it: any) =>
      Array.isArray(it?.itinerary) &&
      it.itinerary.length >= reqPayload.duration_days &&
      it.itinerary.every((d: any) => Array.isArray(d?.activities) && d.activities.length > 0);

    // Keep max_tokens sized conservatively so TPM reservations fit on Groq on_demand tiers
    const placesMaxTokens = 2600;
    const itinMaxTokens = Math.min(3800, Math.max(2400, reqPayload.duration_days * 550 + 800));

    try {
      // Run sequentially instead of Promise.all to avoid bursting Groq tokens-per-minute limits
      const placesRes = await callGroqJson(groqSystem, placesPrompt, placesMaxTokens, groqModelCandidates);
      let placesPart = placesRes.data;
      const orderedModels = Array.from(new Set([placesRes.model, ...groqModelCandidates]));

      if (!isPlacesComplete(placesPart)) {
        placesPart = (await callGroqJson(groqSystem, placesPrompt, placesMaxTokens, orderedModels)).data;
      }
      if (!isPlacesComplete(placesPart)) {
        throw new Error('Groq returned incomplete places or hotels data.');
      }

      const itinRes = await callGroqJson(
        groqSystem,
        buildItineraryPrompt(false),
        itinMaxTokens,
        orderedModels
      );
      let itineraryPart = itinRes.data;

      if (!isItineraryComplete(itineraryPart)) {
        itineraryPart = (
          await callGroqJson(
            groqSystem,
            buildItineraryPrompt(true),
            Math.min(4400, itinMaxTokens + 600),
            Array.from(new Set([itinRes.model, ...orderedModels]))
          )
        ).data;
      }
      if (!isItineraryComplete(itineraryPart)) {
        throw new Error('Groq returned an incomplete itinerary payload.');
      }

      return {
        summary: placesPart.summary,
        historical_places: placesPart.historical_places,
        natural_places: Array.isArray(placesPart.natural_places) ? placesPart.natural_places : [],
        hotels: placesPart.hotels,
        itinerary: itineraryPart.itinerary,
        budget_breakdown: itineraryPart.budget_breakdown || {},
        final_recommendations: itineraryPart.final_recommendations || {},
      };
    } catch (err: any) {
      if (ai) {
        console.info('Groq unavailable or rate-limited; switching to backup Gemini planner:', err?.message);
      } else {
        console.warn('Groq generation failed and no backup AI provider is configured:', err?.message);
      }
    }
  }

  if (!ai) {
    throw new Error('No AI provider is configured on the server.');
  }

  const prompt = `
You are an experienced, warm, deeply knowledgeable human travel guide writing a personalised travel plan for TripMate AI.

${baseTripBrief}

RULES:
1. Return ONLY a single valid JSON object matching this EXACT key structure and numeric types (all budget values MUST be plain numbers, never strings with currency symbols):
${exactShapeExample}
2. Include 3 to 4 REAL historical_places and 3 to 4 REAL natural_places in ${reqPayload.destination}.
3. Include 3 to 4 REAL hotels located in ${reqPayload.destination}. Do not invent guest review scores or confirmed room availability.
4. Build EXACTLY ${reqPayload.duration_days} days in "itinerary" (day_number 1 to ${reqPayload.duration_days}).
5. Every day MUST have 4 to 5 objects in "activities" covering "Morning", "Afternoon", and "Evening", each with a NON-EMPTY "place_name", realistic "duration", and "estimated_expense".
6. Every day MUST have 2 real local spots in "recommended_restaurants".
7. Do NOT repeat the same attraction across multiple days unnecessarily. Day ${reqPayload.duration_days} should include local shopping/souvenirs and return journey prep.
8. Keep "budget_breakdown" numbers realistic so their sum is close to ${reqPayload.currency} ${reqPayload.budget}.
`.trim();

  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      historical_places: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: { type: 'string' },
            location: { type: 'string' },
            description: { type: 'string' },
            historical_background: { type: 'string' },
            why_famous: { type: 'string' },
            visitor_experience: { type: 'string' },
            best_time_to_visit: { type: 'string' },
            visit_duration: { type: 'string' },
            entry_fee_info: { type: 'string' },
          },
          required: [
            'name', 'category', 'location', 'description', 'historical_background',
            'why_famous', 'visitor_experience', 'best_time_to_visit', 'visit_duration', 'entry_fee_info',
          ],
        },
      },
      natural_places: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: { type: 'string' },
            location: { type: 'string' },
            description: { type: 'string' },
            historical_background: { type: 'string' },
            why_famous: { type: 'string' },
            visitor_experience: { type: 'string' },
            best_time_to_visit: { type: 'string' },
            visit_duration: { type: 'string' },
            entry_fee_info: { type: 'string' },
          },
          required: [
            'name', 'category', 'location', 'description', 'historical_background',
            'why_famous', 'visitor_experience', 'best_time_to_visit', 'visit_duration', 'entry_fee_info',
          ],
        },
      },
      hotels: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: { type: 'string' },
            location: { type: 'string' },
            address: { type: 'string' },
            description: { type: 'string' },
            room_info: { type: 'string' },
            estimated_nightly_amount: { type: 'number' },
            amenities: { type: 'array', items: { type: 'string' } },
            distance_to_attractions: { type: 'string' },
          },
          required: [
            'name', 'category', 'location', 'address', 'description', 'room_info',
            'estimated_nightly_amount', 'amenities', 'distance_to_attractions',
          ],
        },
      },
      itinerary: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            day_number: { type: 'integer' },
            theme: { type: 'string' },
            travel_note: { type: 'string' },
            estimated_day_cost: { type: 'number' },
            activities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  order: { type: 'integer' },
                  time_of_day: { type: 'string', enum: ['Morning', 'Afternoon', 'Evening'] },
                  place_name: { type: 'string' },
                  description: { type: 'string' },
                  location: { type: 'string' },
                  duration: { type: 'string' },
                  estimated_expense: { type: 'string' },
                },
                required: [
                  'order', 'time_of_day', 'place_name', 'description',
                  'location', 'duration', 'estimated_expense',
                ],
              },
            },
            recommended_restaurants: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  cuisine: { type: 'string' },
                  area: { type: 'string' },
                  note: { type: 'string' },
                  price_tier: { type: 'string' },
                },
                required: ['name', 'cuisine', 'area', 'note', 'price_tier'],
              },
            },
          },
          required: ['day_number', 'theme', 'travel_note', 'estimated_day_cost', 'activities', 'recommended_restaurants'],
        },
      },
      budget_breakdown: {
        type: 'object',
        properties: {
          flights: { type: 'number' },
          accommodation: { type: 'number' },
          food: { type: 'number' },
          local_transportation: { type: 'number' },
          attraction_tickets: { type: 'number' },
          other: { type: 'number' },
          budget_tips: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'flights', 'accommodation', 'food', 'local_transportation',
          'attraction_tickets', 'other', 'budget_tips',
        ],
      },
      final_recommendations: {
        type: 'object',
        properties: {
          travel_tips: { type: 'array', items: { type: 'string' } },
          important_considerations: { type: 'array', items: { type: 'string' } },
          destination_recommendations: { type: 'array', items: { type: 'string' } },
          budget_suggestions: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'travel_tips', 'important_considerations',
          'destination_recommendations', 'budget_suggestions',
        ],
      },
    },
    required: [
      'summary', 'historical_places', 'natural_places', 'hotels',
      'itinerary', 'budget_breakdown', 'final_recommendations',
    ],
  };

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are an experienced travel guide writing vivid, accurate, well-structured itineraries, historical place notes, natural attraction guides, and honest research-based hotel suggestions.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) throw new Error('The travel planner returned an empty response.');
  return extractJsonObject(text);
}

const app = express();
app.use(express.json({ limit: '1mb' }));

function healthPayload() {
  return {
    status: ai || GROQ_API_KEY ? 'healthy' : 'degraded',
    service: 'TripMate AI',
    timestamp: new Date().toISOString(),
    saved_sessions: getAllTrips().length,
    integrations: {
      llm: GROQ_API_KEY ? 'groq_configured' : ai ? 'gemini_configured' : 'not_configured',
      aviationstack: AVIATIONSTACK_API_KEY ? 'configured' : 'not_configured',
      tavily: TAVILY_API_KEY ? 'configured' : 'not_configured',
    },
  };
}

app.get('/api/health', (_req, res) => res.json(healthPayload()));
app.get('/health', (_req, res) => res.json(healthPayload()));

app.get('/api/trips', (_req, res) => {
  res.json({ trips: getAllTrips() });
});

app.get('/api/trip/:threadId', (req, res) => {
  const threadId = String(req.params.threadId || '').trim();
  const plan = ensureStore()[threadId];
  if (!plan) {
    res.status(404).json({ error: `We could not find a saved trip matching "${threadId}".` });
    return;
  }
  res.json(plan);
});

app.delete('/api/trip/:threadId', (req, res) => {
  const threadId = String(req.params.threadId || '').trim();
  const store = ensureStore();
  if (!store[threadId]) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  delete store[threadId];
  fs.writeFileSync(TRIPS_FILE, JSON.stringify(store, null, 2), 'utf-8');
  res.json({ deleted: true });
});

function isSafePublicImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal'
    ) {
      return false;
    }
    if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
      return false;
    }
    return isUsablePhotoUrl(rawUrl);
  } catch {
    return false;
  }
}

app.get('/api/image-proxy', async (req, res) => {
  const targetUrl = String(req.query.url || '').trim();
  if (!isSafePublicImageUrl(targetUrl)) {
    res.status(400).send('Invalid image URL');
    return;
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: {
        'User-Agent': WIKI_USER_AGENT,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      res.status(upstream.status === 404 ? 404 : 502).send('Upstream image error');
      return;
    }
    if (!isSafePublicImageUrl(upstream.url || targetUrl)) {
      res.status(400).send('Blocked redirect target');
      return;
    }
    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      res.status(415).send('Upstream resource is not an image');
      return;
    }
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > 8 * 1024 * 1024) {
      res.status(413).send('Image too large');
      return;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length > 8 * 1024 * 1024 || buffer.length < 512) {
      res.status(415).send('Invalid image payload');
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch {
    res.status(502).send('Image fetch failed');
  }
});

async function handlePlanTrip(req: Request, res: Response) {
  const body = req.body || {};
  const origin = String(body.origin || '').trim();
  const destination = String(body.destination || '').trim();
  const departure_date = String(body.departure_date || '').trim();
  const return_date = String(body.return_date || '').trim();
  const travellers = Number(body.travellers || 2);
  const budget = Number(body.budget || 0);
  const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 3) || 'USD';
  const preferences = String(body.preferences || '').trim().slice(0, 500);
  const interests: string[] = Array.isArray(body.interests)
    ? body.interests.map((x: any) => String(x).trim()).filter(Boolean).slice(0, 10)
    : [];
  const special_requirements = String(body.special_requirements || '').trim().slice(0, 500);
  const natural_language_request = String(body.natural_language_request || '').trim().slice(0, 1000);

  if (origin.length < 2) {
    res.status(422).json({ error: 'Please enter a valid starting location.' });
    return;
  }
  if (destination.length < 2) {
    res.status(422).json({ error: 'Please enter a valid destination.' });
    return;
  }
  const depMs = Date.parse(departure_date);
  const retMs = Date.parse(return_date);
  if (Number.isNaN(depMs) || Number.isNaN(retMs) || retMs < depMs) {
    res.status(422).json({ error: 'Please choose valid departure and return dates.' });
    return;
  }
  const computedDays = Math.floor((retMs - depMs) / 86400000) + 1;
  if (computedDays > 10) {
    res.status(422).json({ error: 'Please select a trip between 1 and 10 days for detailed itineraries.' });
    return;
  }
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
    res.status(422).json({ error: 'Travellers must be between 1 and 20.' });
    return;
  }
  if (!Number.isFinite(budget) || budget < 100) {
    res.status(422).json({ error: 'Please enter a realistic travel budget (minimum 100).' });
    return;
  }

  const duration_days = computedDays;
  const cityOnly = destination.split(',')[0].trim();
  const thread_id =
    typeof body.thread_id === 'string' && body.thread_id.trim()
      ? body.thread_id.trim().slice(0, 80)
      : `trip_${crypto.randomBytes(6).toString('hex')}`;
  const session_id = `sess_${crypto.randomBytes(5).toString('hex')}`;

  const reqPayload = {
    origin,
    destination,
    departure_date,
    return_date,
    travellers,
    duration_days,
    budget,
    currency,
    preferences,
    interests,
    special_requirements,
    natural_language_request,
    thread_id,
  };

  try {
    const [flightOutput, hotelResearch] = await Promise.all([
      runFlightResearchAgent(origin, destination),
      runHotelResearchAgent(destination, budget, duration_days, preferences, currency),
    ]);

    const generated = await runDeepTravelGenerationAgent(
      reqPayload,
      hotelResearch.nightlyTarget,
      hotelResearch.nights,
      hotelResearch.liveHotels
    );

    const histRaw: any[] = Array.isArray(generated.historical_places)
      ? generated.historical_places.slice(0, 4)
      : [];
    const natRaw: any[] = Array.isArray(generated.natural_places)
      ? generated.natural_places.slice(0, 4)
      : [];
    const hotelsRaw: any[] = Array.isArray(generated.hotels)
      ? generated.hotels
          .filter((h: any) => String(h?.name || h?.hotel_name || h?.title || '').trim().length >= 3)
          .slice(0, 4)
      : [];

    // Resolve destination hero + unique photos for historical/natural places sequentially via throttled queue
    const usedPlaceUrls = new Set<string>();
    const destPhoto = await lookupWikipediaPhoto([cityOnly, `${cityOnly} skyline`, destination]);
    if (destPhoto.url) usedPlaceUrls.add(destPhoto.url);

    const histPhotos: ResolvedPhotoResult[] = [];
    for (const p of histRaw) {
      histPhotos.push(await resolvePlacePhotos(String(p.name || ''), cityOnly, 'historical', usedPlaceUrls));
    }

    const natPhotos: ResolvedPhotoResult[] = [];
    for (const p of natRaw) {
      natPhotos.push(await resolvePlacePhotos(String(p.name || ''), cityOnly, 'natural', usedPlaceUrls));
    }

    // Prefer the top verified landmark photo for the destination hero if city lookup missed or wasn't scenic
    const heroFallbackCandidate = histPhotos[0]?.url || natPhotos[0]?.url || null;
    const effectiveHeroUrl = destPhoto?.url || heroFallbackCandidate;
    const effectiveHeroUrls = Array.from(
      new Set([...(destPhoto?.urls || []), ...(histPhotos[0]?.urls || []), ...(natPhotos[0]?.urls || [])])
    );

    const hotelWikiPhotos = await Promise.all(
      hotelsRaw.map((h) => {
        const tokens = distinctiveHotelTokens(String(h.name || ''));
        return tokens.length
          ? lookupWikipediaPhoto([`${h.name} ${cityOnly}`, String(h.name || '')], tokens.slice(0, 2))
          : Promise.resolve({ url: null, urls: [], source: '', pageUrl: null });
      })
    );

    const usedHotelPhotoUrls = new Set<string>();
    const hotelGalleries = await Promise.all(
      hotelsRaw.map((h, idx) =>
        fetchHotelPhotoGallery(
          String(h.name || h.hotel_name || h.title || '').trim(),
          cityOnly,
          hotelResearch.liveImages,
          hotelWikiPhotos[idx],
          usedHotelPhotoUrls
        )
      )
    );

    const placePhotoMap = new Map<string, string>();

    const historical_places = histRaw.map((p, idx) => {
      const photo = histPhotos[idx];
      const name = String(p.name || 'Historical Landmark').trim();
      if (photo?.url && name.length >= 3) placePhotoMap.set(name.toLowerCase(), photo.url);
      return {
        name,
        kind: 'historical' as const,
        category: String(p.category || 'Heritage Site'),
        location: String(p.location || destination),
        description: String(p.description || ''),
        historical_background: String(p.historical_background || ''),
        why_famous: String(p.why_famous || ''),
        visitor_experience: String(p.visitor_experience || ''),
        best_time_to_visit: String(p.best_time_to_visit || 'Morning or late afternoon'),
        visit_duration: String(p.visit_duration || '1.5–2 hours'),
        entry_fee_info: String(p.entry_fee_info || 'Check official website for current ticket prices.'),
        source_url: photo?.pageUrl || safePlaceSearchUrl(name, destination),
        source_name: photo?.pageUrl ? 'Wikipedia' : 'Web Search',
        image_url: photo?.url || null,
        image_urls: photo?.urls || [],
        image_source: photo?.source || '',
        image_is_placeholder: !photo?.url,
      };
    });

    const natural_places = natRaw.map((p, idx) => {
      const photo = natPhotos[idx];
      const name = String(p.name || 'Scenic Attraction').trim();
      if (photo?.url && name.length >= 3) placePhotoMap.set(name.toLowerCase(), photo.url);
      return {
        name,
        kind: 'natural' as const,
        category: String(p.category || 'Natural Wonder'),
        location: String(p.location || destination),
        description: String(p.description || ''),
        historical_background: String(p.historical_background || ''),
        why_famous: String(p.why_famous || ''),
        visitor_experience: String(p.visitor_experience || ''),
        best_time_to_visit: String(p.best_time_to_visit || 'Sunrise or golden hour'),
        visit_duration: String(p.visit_duration || '2–3 hours'),
        entry_fee_info: String(p.entry_fee_info || 'Verify current access fees locally.'),
        source_url: photo?.pageUrl || safePlaceSearchUrl(name, destination),
        source_name: photo?.pageUrl ? 'Wikipedia' : 'Web Search',
        image_url: photo?.url || null,
        image_urls: photo?.urls || [],
        image_source: photo?.source || '',
        image_is_placeholder: !photo?.url,
      };
    });

    // Strict stop-word-free matching for Tavily hotel URLs + real multi-photo hotel galleries
    const hotels = hotelsRaw.map((h, idx) => {
      const name = String(h.name || h.hotel_name || h.title || '').trim();
      const tokens = distinctiveHotelTokens(name);
      const matchingTavily =
        tokens.length > 0
          ? hotelResearch.liveHotels.find((t: any) => {
              const haystack = `${t.title} ${t.url}`.toLowerCase();
              return tokens.every((tok) => haystack.includes(tok));
            })
          : undefined;

      const media = hotelGalleries[idx];

      const estNightly = Math.max(
        40,
        safeMoney(h.estimated_nightly_amount, hotelResearch.nightlyTarget)
      );
      const totalStay = estNightly * hotelResearch.nights;

      return {
        name,
        category: String(h.category || 'Hotel'),
        location: String(h.location || destination),
        address: String(h.address || `${destination} (confirm exact street address on booking site)`),
        description: String(h.description || ''),
        room_info: String(h.room_info || 'Verify live room categories and availability before booking.'),
        price_per_night: `Est. ~${currency} ${estNightly.toLocaleString()} / night`,
        total_estimated_cost: `Est. ~${currency} ${totalStay.toLocaleString()} for ${hotelResearch.nights} night(s)`,
        amenities: Array.isArray(h.amenities) ? h.amenities.map(String).slice(0, 6) : [],
        distance_to_attractions: String(
          h.distance_to_attractions || `Central to major ${destination} landmarks`
        ),
        rating_info: 'Check verified guest reviews on booking site',
        booking_url: matchingTavily?.url || safeBookingSearchUrl(name, destination),
        source_name: matchingTavily ? 'Tavily Web Search' : 'Research Suggestion',
        data_source: matchingTavily ? ('verified_live' as const) : ('research_suggestion' as const),
        image_url: media.image_url,
        image_urls: media.image_urls,
        gallery: media.gallery,
        image_source: media.image_source,
        image_is_placeholder: media.image_is_placeholder,
      };
    });

    // Build detailed day-by-day itinerary with safe place photo matching
    const itinerary = (generated.itinerary || []).slice(0, duration_days).map((d: any, idx: number) => {
      const rawActivities = Array.isArray(d.activities) ? d.activities : [];
      const activities = rawActivities.map((a: any, aIdx: number) => {
        const isString = typeof a === 'string';
        const placeName = isString
          ? ''
          : String(a.place_name || a.name || a.title || '').trim();
        const description = isString
          ? a
          : String(a.description || a.details || '').trim();
        const lowerSearch = `${placeName} ${description}`.toLowerCase();

        let matchedImg: string | null = null;
        if (placeName.length >= 3) {
          for (const [key, url] of placePhotoMap.entries()) {
            if (key.length >= 3 && (placeName.toLowerCase().includes(key) || key.includes(placeName.toLowerCase()))) {
              matchedImg = url;
              break;
            }
          }
        } else {
          for (const [key, url] of placePhotoMap.entries()) {
            if (key.length >= 4 && lowerSearch.includes(key)) {
              matchedImg = url;
              break;
            }
          }
        }

        const fallbackSlot: 'Morning' | 'Afternoon' | 'Evening' =
          aIdx < 2 ? 'Morning' : aIdx < 4 ? 'Afternoon' : 'Evening';
        const timeSlot: 'Morning' | 'Afternoon' | 'Evening' =
          !isString && (a.time_of_day === 'Morning' || a.time_of_day === 'Afternoon' || a.time_of_day === 'Evening')
            ? a.time_of_day
            : fallbackSlot;

        return {
          order: !isString && Number(a.order) > 0 ? Number(a.order) : aIdx + 1,
          time_of_day: timeSlot,
          place_name: placeName || `Stop ${aIdx + 1}`,
          description,
          location: isString ? destination : String(a.location || destination),
          duration: isString ? '1.5 hours' : String(a.duration || '1.5 hours'),
          estimated_expense: isString ? 'Varies' : String(a.estimated_expense || 'Verify locally'),
          image_url: matchedImg,
        };
      });

      const rawRests = Array.isArray(d.recommended_restaurants)
        ? d.recommended_restaurants
        : Array.isArray(d.restaurants)
        ? d.restaurants
        : [];

      const dayCostFallback = Math.round((budget * 0.32) / Math.max(1, duration_days));

      return {
        day_number: Number(d.day_number || idx + 1),
        date_label: buildDateLabel(departure_date, idx),
        theme: String(d.theme || `Explore ${destination}`),
        activities,
        recommended_restaurants: rawRests.slice(0, 3).map((r: any) => ({
          name: String(r.name || 'Local Dining Spot'),
          cuisine: String(r.cuisine || 'Local cuisine'),
          area: String(r.area || destination),
          note: String(r.note || r.description || ''),
          price_tier: String(r.price_tier || '$$'),
        })),
        estimated_day_cost: safeMoney(d.estimated_day_cost, dayCostFallback),
        travel_note: String(d.travel_note || 'Allow comfortable walking and transit time between stops.'),
      };
    });

    // Safe 6-category budget breakdown (never null / NaN!)
    const bb = generated.budget_breakdown || {};
    const flightsCost = safeMoney(bb.flights, budget * 0.28);
    const accommodationCost = safeMoney(bb.accommodation, budget * 0.32);
    const foodCost = safeMoney(bb.food, budget * 0.17);
    const localTransportCost = safeMoney(bb.local_transportation, budget * 0.08);
    const ticketsCost = safeMoney(bb.attraction_tickets, budget * 0.09);
    const otherCost = safeMoney(bb.other, budget * 0.06);
    const totalEstimated =
      flightsCost + accommodationCost + foodCost + localTransportCost + ticketsCost + otherCost;
    const remainingBudget = Math.round(budget - totalEstimated);

    const warnings: string[] = [];
    if (flightOutput.status !== 'verified_live') {
      warnings.push(
        'Live flight schedules could not be retrieved right now. Verify airline departures and fares before booking.'
      );
    }

    const plan = {
      thread_id,
      session_id,
      created_at: new Date().toISOString(),
      request: reqPayload,
      overview: {
        origin,
        destination,
        departure_date,
        return_date,
        travellers,
        duration_days,
        estimated_total_budget: totalEstimated,
        budget_limit: budget,
        currency,
        preferences: preferences || 'Balanced sightseeing, culture, and dining',
        interests,
        special_requirements,
        summary: String(
          generated.summary ||
            `A personalised ${duration_days}-day journey from ${origin} to ${destination} crafted for ${travellers} traveller(s).`
        ),
        hero_image_url: effectiveHeroUrl,
        hero_image_urls: effectiveHeroUrls,
      },
      historical_places,
      natural_places,
      flights: flightOutput,
      hotels: {
        status: hotels.some((h) => h.data_source === 'verified_live')
          ? ('verified_live' as const)
          : ('research_suggestion' as const),
        summary: `Curated hotel options in ${destination} aligned with your ${currency} ${budget.toLocaleString()} trip budget. Always confirm live room availability, taxes, and official photos before booking.`,
        hotels,
        notes: [
          'Estimated nightly rates and totals are planning targets, not confirmed booking quotes.',
          'Hotels without a verified photograph show a clearly labeled placeholder instead of an unrelated photo.',
        ],
      },
      itinerary,
      budget_breakdown: {
        flights: flightsCost,
        accommodation: accommodationCost,
        food: foodCost,
        local_transportation: localTransportCost,
        attraction_tickets: ticketsCost,
        other: otherCost,
        total_estimated: totalEstimated,
        remaining_budget: remainingBudget,
        budget_limit: budget,
        currency,
        within_budget: totalEstimated <= budget,
        budget_tips: Array.isArray(bb.budget_tips) ? bb.budget_tips.map(String) : [],
        note: `All budget figures are planning estimates in ${currency} for ${travellers} traveller(s). Live airline fares, hotel taxes, and entry fees vary by season.`,
      },
      final_recommendations: {
        travel_tips: generated.final_recommendations?.travel_tips || [],
        important_considerations: generated.final_recommendations?.important_considerations || [],
        destination_recommendations:
          generated.final_recommendations?.destination_recommendations || [],
        budget_suggestions: generated.final_recommendations?.budget_suggestions || [],
      },
      warnings,
      verification_notice:
        'Live flight schedules appear only when returned by AviationStack. Historical descriptions and hotel suggestions are researched guides—always verify current entry fees, opening hours, and room rates on official sites before booking.',
    };

    saveTrip(plan);
    res.json(plan);
  } catch (err: any) {
    console.error('Trip planning error:', err);
    res.status(502).json({
      error:
        err?.message ||
        'We ran into an issue building your itinerary. Please try again in a moment.',
    });
  }
}

app.post('/api/plan-trip', handlePlanTrip);
app.post('/plan-trip', handlePlanTrip);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
});

async function start() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://localhost:${PORT}`);
  });
}

start();
