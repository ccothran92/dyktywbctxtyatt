// ── Month/day article fetcher ───────────────────────────────
// Fetches "April_25" style Wikipedia articles: events as *[[YEAR]] &ndash; description

/** An event from a Wikipedia month/day article, keyed by year. */
export interface YearEvent {
  year: number
  text: string
  wikiUrl?: string
}

// ── Wikimedia API compliance ─────────────────────────────────
// https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits
//
// Requirements implemented here:
//   1. Api-User-Agent header — identifies the app; without it requests fall
//      into the "unidentified" tier (10 req/min instead of 200 req/min).
//   2. Max 3 concurrent requests — per Wikimedia concurrency guidelines.
//   3. Retry on 429 AND 503, respecting Retry-After header.
//   4. Exponential backoff when no Retry-After is provided.

const API_USER_AGENT = 'dyktywbctxtyatt/1.0 (https://github.com/cscothran/dyktywbctxtyatt; educational)'

// ── Concurrency limiter (max 3 per Wikimedia guidelines) ────

const MAX_CONCURRENT = 3
let _active = 0
const _queue: Array<() => void> = []

function acquireSlot(): Promise<void> {
  return new Promise(resolve => {
    if (_active < MAX_CONCURRENT) { _active++; resolve() }
    else _queue.push(() => { _active++; resolve() })
  })
}

function releaseSlot(): void {
  _active--
  _queue.shift()?.()
}

// ── Fetch with retry + exponential backoff ───────────────────

async function fetchWithRetry(url: string, attempt = 1): Promise<Response> {
  const res = await fetch(url, {
    headers: { 'Api-User-Agent': API_USER_AGENT },
  })

  // Retry on 429 (rate limited) and 503 (backend overloaded) — per Wikimedia spec
  if ((res.status === 429 || res.status === 503) && attempt <= 3) {
    const retryAfterSec = res.headers.get('Retry-After')
    const wait = retryAfterSec
      ? parseInt(retryAfterSec, 10) * 1000          // respect Retry-After header
      : Math.min(2 ** attempt * 1000, 30_000)        // exponential backoff, cap 30 s
    await new Promise(r => setTimeout(r, wait))
    return fetchWithRetry(url, attempt + 1)
  }

  return res
}

// ── Cache & public API ───────────────────────────────────────

const dayCache = new Map<string, YearEvent[]>()

/**
 * Fetch all events from a Wikipedia month/day article (e.g. "April_25").
 * Returns events sorted ascending by year.
 * Complies with Wikimedia rate-limit guidelines: identified client,
 * max 3 concurrent requests, retry with backoff on 429/503.
 */
export async function fetchDayArticleEvents(monthName: string, day: number): Promise<YearEvent[]> {
  const key = `${monthName}_${day}`
  if (dayCache.has(key)) return dayCache.get(key)!

  const params = new URLSearchParams({
    action: 'parse',
    page: key,
    prop: 'wikitext',
    format: 'json',
    origin: '*',
  })

  await acquireSlot()
  let res: Response
  try {
    res = await fetchWithRetry(`https://en.wikipedia.org/w/api.php?${params}`)
  } finally {
    releaseSlot()
  }

  if (!res.ok) throw new Error(`HTTP ${res.status}`)

  const json = await res.json() as {
    parse?: { wikitext?: { '*': string } }
    error?: { info: string }
  }

  if (json.error) throw new Error(json.error.info)
  const wikitext = json.parse?.wikitext?.['*'] ?? ''
  const events = parseDayWikiEvents(wikitext)
  dayCache.set(key, events)
  return events
}

// ── Wikitext parser ─────────────────────────────────────────

function parseDayWikiEvents(wikitext: string): YearEvent[] {
  const start = wikitext.indexOf('==Events==')
  if (start === -1) return []

  const rest = wikitext.slice(start + 10)
  const stop = rest.search(/\n==[^=]/)
  const section = stop >= 0 ? rest.slice(0, stop) : rest

  const events: YearEvent[] = []

  for (const line of section.split('\n')) {
    if (!line.startsWith('*') || line.startsWith('**')) continue
    const content = line.slice(1).trim()

    const m = content.match(/^\[\[(\d{1,4}(?:\s*BC)?)\]\]\s*&ndash;\s*(.+)/i)
    if (!m) continue

    const rawYear = m[1].trim()
    const isBC = /BC$/i.test(rawYear)
    const yearNum = parseInt(rawYear, 10)
    if (isNaN(yearNum)) continue
    const year = isBC ? -yearNum : yearNum

    const rawText = m[2]
    const text = cleanWikitext(rawText)
    if (!text) continue

    events.push({ year, text, wikiUrl: firstWikiLink(rawText) })
  }

  return events.sort((a, b) => a.year - b.year)
}

function cleanWikitext(raw: string): string {
  return raw
    .replace(/\[\[([^\]]+)\]\]/g, (_m, inner: string) => {
      const p = inner.indexOf('|')
      if (p >= 0) return inner.slice(p + 1)
      const h = inner.indexOf('#')
      return h >= 0 ? inner.slice(0, h) : inner
    })
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstWikiLink(raw: string): string | undefined {
  const m = raw.match(/\[\[([^\]|#]+)(?:[|#][^\]]+)?\]\]/)
  return m
    ? `https://en.wikipedia.org/wiki/${encodeURIComponent(m[1].replace(/ /g, '_'))}`
    : undefined
}
