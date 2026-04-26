import type { MonthEvent } from './types'

const cache = new Map<string, MonthEvent[]>()
const thumbCache = new Map<string, string | null>()

/**
 * Fetch the Wikipedia article thumbnail URL for a given article title
 * (already URL-encoded, e.g. "Treaty_of_Angra_de_Cintra").
 */
export async function fetchThumbnail(encodedTitle: string): Promise<string | null> {
  if (thumbCache.has(encodedTitle)) return thumbCache.get(encodedTitle)!
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodedTitle}`,
      { headers: { 'Api-User-Agent': 'dyktywbctxtyatt/1.0 (educational project)' } },
    )
    if (!res.ok) { thumbCache.set(encodedTitle, null); return null }
    const json = await res.json() as { thumbnail?: { source: string } }
    const url = json.thumbnail?.source ?? null
    thumbCache.set(encodedTitle, url)
    return url
  } catch {
    thumbCache.set(encodedTitle, null)
    return null
  }
}

/**
 * Fetch Wikipedia's rendered HTML for a "Month Year" article (e.g. "April_1958"),
 * then parse events from the day sections.
 *
 * Actual HTML structure (modern Wikipedia day-chronicle format):
 *   <div class="mw-heading mw-heading2"><h2>April 1, 1958 (Tuesday)</h2></div>
 *   <ul>
 *     <li>Spain ended its protectorate over Morocco…</li>
 *     <li>Born: Dr. Hasnat Khan…</li>   ← filtered out
 *   </ul>
 *   <div class="mw-heading mw-heading2"><h2>April 2, 1958 (Wednesday)</h2></div>
 *   …
 */
export async function fetchMonthYearEvents(monthName: string, year: number): Promise<MonthEvent[]> {
  const page = `${monthName}_${year}`
  if (cache.has(page)) return cache.get(page)!

  const params = new URLSearchParams({
    action: 'parse',
    page,
    prop: 'text',
    format: 'json',
    origin: '*',
    disablelimitreport: '1',
    disableeditsection: '1',
  })

  const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)

  const json = await res.json() as {
    parse?: { text?: { '*': string } }
    error?: { info: string }
  }

  if (json.error) throw new Error(json.error.info)
  const html = json.parse?.text?.['*']
  if (!html) throw new Error('No HTML in response')

  const events = parseHtmlEvents(html)
  cache.set(page, events)
  return events
}

// ── DOM parser ──────────────────────────────────────────────

// "April 1, 1958 (Tuesday)" or "April 1" — capture month + day
const DATE_RE = /([A-Za-z]+)\s+(\d{1,2})(?:,|\s|$)/

// <li> entries to skip
const SKIP_RE = /^(Born|Died|Deaths?|Births?)[\s:]/i

function parseHtmlEvents(html: string): MonthEvent[] {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')

  const root = doc.querySelector('.mw-parser-output') ?? doc.body
  const events: MonthEvent[] = []
  let currentDay: { month: string; day: number } | null = null

  for (const child of root.children) {
    // Day heading is inside a .mw-heading div; h2 may also appear bare
    const h2 = child.querySelector('h2') ?? (child.tagName === 'H2' ? child : null)
    if (h2) {
      const text = (h2.textContent ?? '').replace(/\[.*?\]/g, '').trim()
      const m = DATE_RE.exec(text)
      currentDay = m ? { month: m[1], day: parseInt(m[2], 10) } : null
      continue
    }

    if (!currentDay || child.tagName !== 'UL') continue

    for (const li of child.querySelectorAll<HTMLLIElement>(':scope > li')) {
      const clone = li.cloneNode(true) as HTMLLIElement
      clone.querySelectorAll('sup, .reference, .noprint, .mw-cite-backlink').forEach(n => n.remove())

      const text = (clone.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (!text || text.length < 15 || SKIP_RE.test(text)) continue

      // First substantive Wikipedia link (skip links with colons — File:, Help:, etc.)
      const link = clone.querySelector<HTMLAnchorElement>('a[href^="/wiki/"]:not([href*=":"])')
      const wikiUrl = link ? `https://en.wikipedia.org${link.getAttribute('href')}` : undefined

      events.push({ month: currentDay.month, day: currentDay.day, text, wikiUrl })
    }
  }

  events.sort((a, b) => a.day - b.day)
  return events
}
