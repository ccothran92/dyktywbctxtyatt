import type { AppState, MonthEvent } from './types'
import { getMirrorYearForAge, formatMonthYear } from './date-utils'
import { fetchMonthYearEvents, fetchThumbnail } from './wikipedia'

// ── Seeded random helpers ─────────────────────────────────────

function seededRandom(seed: number): () => number {
  let s = (seed ^ 0xdeadbeef) >>> 0
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) >>> 0
    s = Math.imul(s ^ (s >>> 12), 0x297a2d39) >>> 0
    s = (s ^ (s >>> 15)) >>> 0
    return s / 0x100000000
  }
}

function seededSample<T>(arr: T[], n: number, seed: number): T[] {
  if (arr.length <= n) return [...arr]
  const rng = seededRandom(seed)
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, n)
}

// ── Event item construction ───────────────────────────────────

function createEventItem(event: MonthEvent, birthDay: number): HTMLElement {
  const item = document.createElement('div')
  item.className = 'event-item'
  item.dataset.day = String(event.day)
  item.dataset.month = event.month
  if (event.day === birthDay) item.classList.add('event-item--birthday')

  const content = document.createElement('div')
  content.className = 'event-item-content'

  const dateEl = document.createElement('div')
  dateEl.className = 'event-item-date'
  dateEl.textContent = `${event.month} ${event.day}`

  const textEl = document.createElement('div')
  textEl.className = 'event-item-text'
  if (event.wikiUrl) {
    const a = document.createElement('a')
    a.href = event.wikiUrl
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = event.text
    textEl.appendChild(a)
  } else {
    textEl.textContent = event.text
  }

  content.appendChild(dateEl)
  content.appendChild(textEl)
  item.appendChild(content)
  return item
}

// ── Async photo injection ─────────────────────────────────────

async function addPhotosToCard(card: HTMLElement, events: MonthEvent[]): Promise<void> {
  const age = parseInt(card.dataset.age ?? '0', 10)
  const candidates = events.filter(e => e.wikiUrl)
  if (candidates.length === 0) return

  // Pick 2 events deterministically from this age's seed
  const picks = seededSample(candidates, 2, age * 6547)

  const results = await Promise.all(
    picks.map(async e => ({
      event: e,
      url: await fetchThumbnail(e.wikiUrl!.split('/wiki/')[1] ?? ''),
    })),
  )
  const valid = results.filter(r => r.url)

  const eventsEl = card.querySelector('.card-events')
  if (!eventsEl) return

  // ── Hero photo: full-width at top of events section ────────
  if (valid[0]) {
    const { event, url } = valid[0]
    const figure = document.createElement('figure')
    figure.className = 'photo-hero'

    const img = document.createElement('img')
    img.src = url!
    img.alt = event.text.slice(0, 120)
    img.loading = 'lazy'
    img.addEventListener('load', () => img.classList.add('photo-visible'), { once: true })

    const caption = document.createElement('figcaption')
    caption.className = 'photo-hero-caption'
    const dateSpan = document.createElement('span')
    dateSpan.className = 'photo-date-tag'
    dateSpan.textContent = `${event.month} ${event.day}`
    const captionText = document.createTextNode(
      ` — ${event.text.length > 130 ? event.text.slice(0, 130) + '…' : event.text}`,
    )
    caption.appendChild(dateSpan)
    caption.appendChild(captionText)

    figure.appendChild(img)
    figure.appendChild(caption)
    eventsEl.insertBefore(figure, eventsEl.firstChild)
  }

  // ── Thumbnail: side image on a specific event item ─────────
  if (valid[1]) {
    const { event, url } = valid[1]
    const item = card.querySelector<HTMLElement>(`.event-item[data-day="${event.day}"]`)
    if (item) {
      const img = document.createElement('img')
      img.src = url!
      img.className = 'event-item-thumb'
      img.alt = ''
      img.loading = 'lazy'
      img.addEventListener('load', () => img.classList.add('photo-visible'), { once: true })
      item.classList.add('event-item--has-thumb')
      item.insertBefore(img, item.firstChild)
    }
  }
}

// ── Age card construction ─────────────────────────────────────

function createAgeCard(age: number, state: AppState, events: MonthEvent[]): HTMLElement {
  const { currentAgeYears, birthMonthName, birthYear, birthDate } = state
  const mirrorYear = getMirrorYearForAge(birthYear, age)
  const isCurrent = age === currentAgeYears
  const period = formatMonthYear(birthMonthName, mirrorYear)
  const todayYear = birthYear + age

  const timeRef = isCurrent ? 'than to today' : `than to ${todayYear}`

  const dyk = isCurrent
    ? `Did you know you were born closer to ${period} than to today?`
    : age < currentAgeYears
      ? `When you were ${age}, you were born closer to ${period} ${timeRef}.`
      : `When you are ${age}, you will have been born closer to ${period} ${timeRef}.`

  const card = document.createElement('article')
  card.className = 'age-card'
  if (isCurrent) card.classList.add('age-card--current')
  card.dataset.age = String(age)

  // Header
  const header = document.createElement('div')
  header.className = 'card-header'
  header.innerHTML = `
    <div class="card-header-top">
      <div class="card-period">${period}</div>
      <div class="card-age-label">${isCurrent ? 'right now' : `age ${age}`}</div>
    </div>
  `
  card.appendChild(header)

  // DYK statement
  const dykEl = document.createElement('div')
  dykEl.className = 'card-dyk'
  dykEl.textContent = dyk
  card.appendChild(dykEl)

  // Events list
  const eventsEl = document.createElement('div')
  eventsEl.className = 'card-events'

  const birthDay = birthDate.getDate()
  if (events.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'event-empty'
    empty.textContent = 'No events found for this period.'
    eventsEl.appendChild(empty)
  } else {
    for (const event of events) {
      eventsEl.appendChild(createEventItem(event, birthDay))
    }
  }

  card.appendChild(eventsEl)
  return card
}

function createLoadingCard(age: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'age-card age-card--loading'
  el.dataset.age = String(age)
  el.innerHTML = `<div class="loading-pulse"></div>`
  return el
}

function createBirthWall(): HTMLElement {
  const el = document.createElement('div')
  el.id = 'birth-wall'
  el.innerHTML = `
    <div class="birth-wall-inner">
      <div class="birth-wall-star">★</div>
      <div class="birth-wall-text">And then you were born.</div>
    </div>
  `
  return el
}

// ── Main feed renderer ────────────────────────────────────────

export function renderFeed(state: AppState, onAgeChange?: (age: number) => void): HTMLElement {
  const { currentAgeYears, birthMonthName, birthYear } = state
  const currentMirrorYear = getMirrorYearForAge(birthYear, currentAgeYears)
  const currentPeriod = formatMonthYear(birthMonthName, currentMirrorYear)

  let minAge = currentAgeYears
  let maxAge = currentAgeYears
  let atTopBound = false
  let loadingTop = false
  let loadingBottom = false

  const wrapper = document.createElement('div')
  wrapper.id = 'feed-wrapper'

  const header = document.createElement('header')
  header.id = 'dyk-header'
  header.innerHTML = `
    <p>Did you know you were born closer to <strong>${currentPeriod}</strong> than to today?</p>
  `
  wrapper.appendChild(header)

  const layout = document.createElement('div')
  layout.id = 'feed-layout'
  wrapper.appendChild(layout)

  const scroll = document.createElement('main')
  scroll.id = 'feed-scroll'
  layout.appendChild(scroll)

  const sentinelTop = document.createElement('div')
  sentinelTop.className = 'sentinel sentinel--top'
  scroll.appendChild(sentinelTop)

  const sentinelBottom = document.createElement('div')
  sentinelBottom.className = 'sentinel sentinel--bottom'
  scroll.appendChild(sentinelBottom)

  // ── Load helpers ──────────────────────────────────────────

  async function loadCard(age: number, position: 'top' | 'bottom'): Promise<void> {
    const mirrorYear = getMirrorYearForAge(birthYear, age)
    const placeholder = createLoadingCard(age)

    if (position === 'top') {
      sentinelTop.insertAdjacentElement('afterend', placeholder)
    } else {
      sentinelBottom.insertAdjacentElement('beforebegin', placeholder)
    }

    let events: MonthEvent[] = []
    try {
      events = await fetchMonthYearEvents(birthMonthName, mirrorYear)
    } catch {
      placeholder.innerHTML = `
        <div class="card-error">
          Could not load events for ${birthMonthName} ${mirrorYear}.
          <button class="retry-btn">Retry</button>
        </div>`
      placeholder.querySelector('.retry-btn')?.addEventListener('click', () => {
        placeholder.remove()
        void loadCard(age, position)
      })
      return
    }

    const card = createAgeCard(age, state, events)

    if (position === 'top') {
      const heightBefore = scroll.scrollHeight
      const scrollBefore = scroll.scrollTop
      placeholder.replaceWith(card)
      scroll.scrollTop = scrollBefore + (scroll.scrollHeight - heightBefore)
    } else {
      placeholder.replaceWith(card)
    }

    // Async: inject photos after the card is in the DOM
    void addPhotosToCard(card, events)
  }

  async function loadEarlierAge(): Promise<void> {
    if (loadingTop || atTopBound) return
    loadingTop = true
    const nextAge = minAge - 1
    if (nextAge < 1) {
      atTopBound = true
      sentinelTop.insertAdjacentElement('afterend', createBirthWall())
      ioTop.disconnect()
    } else {
      minAge = nextAge
      await loadCard(nextAge, 'top')
    }
    loadingTop = false
  }

  async function loadLaterAge(): Promise<void> {
    if (loadingBottom) return
    loadingBottom = true
    maxAge++
    await loadCard(maxAge, 'bottom')
    loadingBottom = false
  }

  // ── Scroll tracking ───────────────────────────────────────

  function getMostVisibleAge(): number {
    const mid = scroll.scrollTop + scroll.clientHeight / 2
    let bestAge = currentAgeYears
    let bestDist = Infinity
    for (const card of scroll.querySelectorAll<HTMLElement>('.age-card[data-age]')) {
      const dist = Math.abs(card.offsetTop + card.offsetHeight / 2 - mid)
      if (dist < bestDist) { bestDist = dist; bestAge = parseInt(card.dataset.age!, 10) }
    }
    return bestAge
  }

  if (onAgeChange) {
    scroll.addEventListener('scroll', () => { onAgeChange(getMostVisibleAge()) }, { passive: true })
  }

  // ── IntersectionObservers ─────────────────────────────────

  const ioTop = new IntersectionObserver(
    (entries) => { if (entries[0].isIntersecting) void loadEarlierAge() },
    { root: scroll, rootMargin: '400px 0px 0px 0px' },
  )
  const ioBottom = new IntersectionObserver(
    (entries) => { if (entries[0].isIntersecting) void loadLaterAge() },
    { root: scroll, rootMargin: '0px 0px 400px 0px' },
  )

  // ── Bootstrap ─────────────────────────────────────────────

  void loadCard(currentAgeYears, 'bottom').then(() => {
    const currentCard = scroll.querySelector<HTMLElement>('.age-card--current')
    if (currentCard) {
      currentCard.scrollIntoView({ block: 'start' })
      scroll.scrollTop -= 24
    }
    onAgeChange?.(currentAgeYears)
    ioTop.observe(sentinelTop)
    ioBottom.observe(sentinelBottom)
  })

  return wrapper
}
