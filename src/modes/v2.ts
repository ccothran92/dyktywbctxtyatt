/**
 * V2 — Day-based analysis mode.
 *
 * Each card contains an inner scrollable timeline of calendar dates centered
 * on the mirror date, showing only dates that have events for the mirror year.
 * Dates with no events for that year are silently skipped.
 *
 * Outer feed scroll → moves between year cards (ages)
 * Inner card scroll → moves through months and days within that year
 */
import type { AnalysisMode, CardBase, LoadMoreResult } from './types'
import type { AppState } from '../types'
import { MONTH_NAMES, getMirrorYearForAge, formatMonthYear } from '../date-utils'
import { fetchDayArticleEvents, type YearEvent } from '../wikipedia'

// ── Constants ─────────────────────────────────────────────────

const PREFETCH_RADIUS = 7   // days pre-fetched on mount (throttled to 3 concurrent)
const LOAD_TARGET     = 5   // min event-days to surface per scroll trigger
const SEARCH_LIMIT    = 180 // max days to search in one direction before giving up

// ── Card data type ────────────────────────────────────────────

export interface V2Card extends CardBase {
  mirrorYear: number
  mirrorMonth: string
  mirrorDay: number
  mirrorDayEvents: YearEvent[]
}

// ── Helpers ───────────────────────────────────────────────────

function shiftDate(base: Date, delta: number): { month: string; day: number } {
  const d = new Date(base)
  d.setDate(d.getDate() + delta)
  return { month: MONTH_NAMES[d.getMonth()], day: d.getDate() }
}

function filterYear(events: YearEvent[], year: number): YearEvent[] {
  return events.filter(e => e.year === year)
}

// ── DOM helpers ───────────────────────────────────────────────

function renderYearEvent(e: YearEvent): HTMLElement {
  const row = document.createElement('div')
  row.className = 'year-event'

  const yearEl = document.createElement('span')
  yearEl.className = 'year-tag'
  yearEl.textContent = e.year < 0 ? `${-e.year} BC` : String(e.year)

  const textEl = document.createElement('div')
  textEl.className = 'year-text'
  if (e.wikiUrl) {
    const a = document.createElement('a')
    a.href = e.wikiUrl
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = e.text
    textEl.appendChild(a)
  } else {
    textEl.textContent = e.text
  }

  row.appendChild(yearEl)
  row.appendChild(textEl)
  return row
}

/** Only call this when filteredEvents.length > 0 — no empty-state rendering here. */
function createDateGroup(
  month: string,
  day: number,
  filteredEvents: YearEvent[],
  isMirrorDay: boolean,
): HTMLElement {
  const group = document.createElement('div')
  group.className = `v2-date-group${isMirrorDay ? ' v2-date-group--mirror' : ''}`

  const header = document.createElement('div')
  header.className = 'v2-date-header'
  header.textContent = isMirrorDay ? `${month} ${day}  ★` : `${month} ${day}`
  group.appendChild(header)

  for (const e of filteredEvents) group.appendChild(renderYearEvent(e))
  return group
}

// ── Inner scroll wiring ───────────────────────────────────────

function mountV2Card(card: V2Card, el: HTMLElement): Promise<void> {
  const { mirrorYear, mirrorMonth, mirrorDay, mirrorDayEvents } = card

  const mirrorBase = new Date(mirrorYear, MONTH_NAMES.indexOf(mirrorMonth), mirrorDay)

  // How far we've searched (not just displayed) in each direction
  let searchedFrom = 0
  let searchedTo   = 0
  let loadingTop   = false
  let loadingBot   = false

  // Cache of raw (unfiltered) events per "Month_Day"
  const rawCache = new Map<string, YearEvent[]>()
  rawCache.set(`${mirrorMonth}_${mirrorDay}`, mirrorDayEvents)

  // ── Inner scroll container ────────────────────────────────

  const inner = document.createElement('div')
  inner.className = 'v2-inner-scroll'

  const sentTop = document.createElement('div')
  sentTop.className = 'v2-inner-sentinel'
  const sentBot = document.createElement('div')
  sentBot.className = 'v2-inner-sentinel'

  inner.appendChild(sentTop)
  inner.appendChild(sentBot)
  el.querySelector('.card-dyk')?.insertAdjacentElement('afterend', inner)

  // ── Fetch helper ──────────────────────────────────────────

  async function fetchDay(delta: number): Promise<YearEvent[]> {
    const { month, day } = shiftDate(mirrorBase, delta)
    const key = `${month}_${day}`
    if (!rawCache.has(key)) {
      const events = await fetchDayArticleEvents(month, day).catch(() => [] as YearEvent[])
      rawCache.set(key, events)
    }
    return rawCache.get(key)!
  }

  // ── Group insertion ───────────────────────────────────────

  function insertGroup(delta: number, filtered: YearEvent[], position: 'top' | 'bottom'): void {
    const { month, day } = shiftDate(mirrorBase, delta)
    const isMirror = month === mirrorMonth && day === mirrorDay
    const group = createDateGroup(month, day, filtered, isMirror)

    if (position === 'top') {
      const hBefore = inner.scrollHeight
      const sBefore = inner.scrollTop
      sentTop.insertAdjacentElement('afterend', group)
      inner.scrollTop = sBefore + (inner.scrollHeight - hBefore)
    } else {
      sentBot.insertAdjacentElement('beforebegin', group)
    }
  }

  // ── Load earlier: search backward until LOAD_TARGET event-days found ──

  async function loadEarlier(): Promise<void> {
    if (loadingTop) return
    loadingTop = true
    let found = 0

    while (found < LOAD_TARGET && searchedFrom > -SEARCH_LIMIT) {
      searchedFrom--
      const raw = await fetchDay(searchedFrom)
      const filtered = filterYear(raw, mirrorYear)
      if (filtered.length > 0) {
        insertGroup(searchedFrom, filtered, 'top')
        found++
      }
    }

    loadingTop = false
  }

  // ── Load later: search forward until LOAD_TARGET event-days found ────

  async function loadLater(): Promise<void> {
    if (loadingBot) return
    loadingBot = true
    let found = 0

    while (found < LOAD_TARGET && searchedTo < SEARCH_LIMIT) {
      searchedTo++
      const raw = await fetchDay(searchedTo)
      const filtered = filterYear(raw, mirrorYear)
      if (filtered.length > 0) {
        insertGroup(searchedTo, filtered, 'bottom')
        found++
      }
    }

    loadingBot = false
  }

  // ── IntersectionObservers scoped to the inner scroll ──────

  const ioOpts = { root: inner, rootMargin: '150px 0px 150px 0px' }
  new IntersectionObserver(e => { if (e[0].isIntersecting) void loadEarlier() }, ioOpts)
    .observe(sentTop)
  new IntersectionObserver(e => { if (e[0].isIntersecting) void loadLater() }, ioOpts)
    .observe(sentBot)

  // ── Bootstrap: pre-fetch ±PREFETCH_RADIUS days in parallel, ──
  //              then display only those with events for mirrorYear.

  // Return the bootstrap promise so the feed can await it before centering
  return (async () => {
    // Fetch all days in parallel (cache populated as a side effect)
    await Promise.all(
      Array.from({ length: PREFETCH_RADIUS * 2 }, (_, i) => {
        const d = i < PREFETCH_RADIUS ? -(PREFETCH_RADIUS - i) : i - PREFETCH_RADIUS + 1
        return fetchDay(d)
      }),
    )
    searchedFrom = -PREFETCH_RADIUS
    searchedTo   =  PREFETCH_RADIUS

    // Render mirror day first
    const mirrorFiltered = filterYear(mirrorDayEvents, mirrorYear)
    if (mirrorFiltered.length > 0) insertGroup(0, mirrorFiltered, 'bottom')

    // Render earlier days (closest first → correct DOM order)
    for (let d = -1; d >= -PREFETCH_RADIUS; d--) {
      const { month, day } = shiftDate(mirrorBase, d)
      const filtered = filterYear(rawCache.get(`${month}_${day}`) ?? [], mirrorYear)
      if (filtered.length > 0) insertGroup(d, filtered, 'top')
    }

    // Render later days
    for (let d = 1; d <= PREFETCH_RADIUS; d++) {
      const { month, day } = shiftDate(mirrorBase, d)
      const filtered = filterYear(rawCache.get(`${month}_${day}`) ?? [], mirrorYear)
      if (filtered.length > 0) insertGroup(d, filtered, 'bottom')
    }

    // Position mirror group in the upper third of the inner scroll
    const mirrorGroup = inner.querySelector<HTMLElement>('.v2-date-group--mirror')
    if (mirrorGroup) inner.scrollTop = mirrorGroup.offsetTop - inner.clientHeight / 3
  })()
}

// ── Mode implementation ───────────────────────────────────────

async function buildCard(age: number, state: AppState): Promise<V2Card> {
  const { birthDate, birthYear } = state
  const mirrorYear  = getMirrorYearForAge(birthYear, age)
  const mirrorDate  = new Date(birthDate)
  mirrorDate.setFullYear(mirrorYear)

  const mirrorMonth = MONTH_NAMES[mirrorDate.getMonth()]
  const mirrorDay   = mirrorDate.getDate()
  const mirrorDayEvents = await fetchDayArticleEvents(mirrorMonth, mirrorDay)

  return { age, key: `v2-${age}`, mirrorYear, mirrorMonth, mirrorDay, mirrorDayEvents }
}

export const v2Mode: AnalysisMode = {
  id: 'v2',
  label: 'By date',
  description: 'Explore events day-by-day around your mirror date, filtered to that exact year.',

  async getInitialCards(state) {
    return [await buildCard(state.currentAgeYears, state)]
  },

  async loadMore(direction, cursor, state): Promise<LoadMoreResult> {
    const nextAge = direction === 'earlier' ? cursor.age - 1 : cursor.age + 1
    if (nextAge < 1) return { cards: [], exhausted: true }
    return { cards: [await buildCard(nextAge, state)], exhausted: false }
  },

  renderCard(card, state) {
    const { currentAgeYears, birthMonthName, birthYear } = state
    const v2 = card as V2Card
    const isCurrent = v2.age === currentAgeYears
    const period = formatMonthYear(birthMonthName, v2.mirrorYear)
    const todayYear = birthYear + v2.age

    const dyk = isCurrent
      ? `Did you know you were born closer to ${period} than to today?`
      : v2.age < currentAgeYears
        ? `When you were ${v2.age}, you were born closer to ${period} than to ${todayYear}.`
        : `When you are ${v2.age}, you will have been born closer to ${period} than to ${todayYear}.`

    const el = document.createElement('article')
    el.className = `age-card v2-card${isCurrent ? ' age-card--current' : ''}`
    el.dataset.age = String(v2.age)

    const header = document.createElement('div')
    header.className = 'card-header'
    header.innerHTML = `
      <div class="card-header-top">
        <div class="card-period">${period}</div>
        <div class="card-age-badge">
          <span class="card-age-eyebrow">${isCurrent ? 'Right now' : 'Viewing'}</span>
          <span class="card-age-num">Age ${v2.age}</span>
        </div>
      </div>`
    el.appendChild(header)

    const dykEl = document.createElement('div')
    dykEl.className = 'card-dyk'
    dykEl.textContent = dyk
    el.appendChild(dykEl)

    return el
  },

  afterMount(card, el) {
    return mountV2Card(card as V2Card, el)
  },

  canLoadMore(direction, cursor) {
    return direction === 'earlier' ? cursor.age > 1 : true
  },
}
