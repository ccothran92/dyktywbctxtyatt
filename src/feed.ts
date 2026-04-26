/**
 * Mode-agnostic scroll feed shell.
 *
 * Owns: DOM layout, scroll position, IntersectionObserver, birth wall,
 * and the onAgeChange callback.
 *
 * Does NOT know: what cards contain, how they're fetched, or how they're
 * rendered. All of that is delegated to the AnalysisMode.
 */
import type { AppState } from './types'
import type { AnalysisMode, CardBase } from './modes/types'
import { MONTH_NAMES, getMirrorYearForAge, formatMonthYear } from './date-utils'

function createBirthWall(): HTMLElement {
  const el = document.createElement('div')
  el.id = 'birth-wall'
  el.innerHTML = `
    <div class="birth-wall-inner">
      <div class="birth-wall-star">★</div>
      <div class="birth-wall-text">And then you were born.</div>
    </div>`
  return el
}

function createLoadingCard(age: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'age-card age-card--loading'
  el.dataset.age = String(age)
  el.innerHTML = `<div class="loading-pulse"></div>`
  return el
}

export function renderFeed(
  mode: AnalysisMode,
  state: AppState,
  onAgeChange?: (age: number) => void,
): HTMLElement {
  const { currentAgeYears, birthMonthName, birthYear } = state
  const mirrorYear = getMirrorYearForAge(birthYear, currentAgeYears)
  const currentPeriod = formatMonthYear(birthMonthName, mirrorYear)

  let minCard: CardBase | null = null
  let maxCard: CardBase | null = null
  let loadingTop = false
  let loadingBottom = false

  // ── DOM skeleton ──────────────────────────────────────────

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

  // ── Card insertion ────────────────────────────────────────

  /** Place a rendered element into the scroll container. */
  function placeCard(el: HTMLElement, position: 'top' | 'bottom'): void {
    if (position === 'top') {
      const heightBefore = scroll.scrollHeight
      const scrollBefore = scroll.scrollTop
      sentinelTop.insertAdjacentElement('afterend', el)
      scroll.scrollTop = scrollBefore + (scroll.scrollHeight - heightBefore)
    } else {
      sentinelBottom.insertAdjacentElement('beforebegin', el)
    }
  }

  /** Insert a card and fire afterMount without waiting (used during scroll loading). */
  function insertCard(card: CardBase, position: 'top' | 'bottom'): HTMLElement {
    const el = mode.renderCard(card, state)
    placeCard(el, position)
    void mode.afterMount?.(card, el, state)
    return el
  }

  /** Insert a card and await afterMount (used during bootstrap for correct centering). */
  async function insertCardAndWait(card: CardBase, position: 'top' | 'bottom'): Promise<HTMLElement> {
    const el = mode.renderCard(card, state)
    placeCard(el, position)
    await mode.afterMount?.(card, el, state)
    return el
  }

  // ── Load helpers ──────────────────────────────────────────

  async function loadEarlier(): Promise<void> {
    if (loadingTop || !minCard) return
    if (!mode.canLoadMore('earlier', minCard)) return

    loadingTop = true
    const placeholder = createLoadingCard(minCard.age - 1)
    const heightBefore = scroll.scrollHeight
    const scrollBefore = scroll.scrollTop
    sentinelTop.insertAdjacentElement('afterend', placeholder)
    scroll.scrollTop = scrollBefore + (scroll.scrollHeight - heightBefore)

    try {
      const { cards, exhausted } = await mode.loadMore('earlier', minCard, state)
      placeholder.remove()

      if (exhausted || cards.length === 0) {
        const wall = createBirthWall()
        const hb = scroll.scrollHeight
        const sb = scroll.scrollTop
        sentinelTop.insertAdjacentElement('afterend', wall)
        scroll.scrollTop = sb + (scroll.scrollHeight - hb)
        ioTop.disconnect()
      } else {
        for (const card of [...cards].reverse()) {
          insertCard(card, 'top')
          minCard = card
        }
      }
    } catch {
      placeholder.textContent = 'Could not load earlier events.'
    } finally {
      loadingTop = false
    }
  }

  async function loadLater(): Promise<void> {
    if (loadingBottom || !maxCard) return
    loadingBottom = true

    const placeholder = createLoadingCard(maxCard.age + 1)
    sentinelBottom.insertAdjacentElement('beforebegin', placeholder)

    try {
      const { cards } = await mode.loadMore('later', maxCard, state)
      placeholder.remove()
      for (const card of cards) {
        insertCard(card, 'bottom')
        maxCard = card
      }
    } catch {
      placeholder.textContent = 'Could not load later events.'
    } finally {
      loadingBottom = false
    }
  }

  // ── Scroll age tracking ───────────────────────────────────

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
    scroll.addEventListener('scroll', () => onAgeChange(getMostVisibleAge()), { passive: true })
  }

  // ── IntersectionObservers ─────────────────────────────────

  const ioTop = new IntersectionObserver(
    entries => { if (entries[0].isIntersecting) void loadEarlier() },
    { root: scroll, rootMargin: '400px 0px 0px 0px' },
  )
  const ioBottom = new IntersectionObserver(
    entries => { if (entries[0].isIntersecting) void loadLater() },
    { root: scroll, rootMargin: '0px 0px 400px 0px' },
  )

  // ── Bootstrap ─────────────────────────────────────────────

  void mode.getInitialCards(state).then(async cards => {
    for (const card of cards) {
      await insertCardAndWait(card, 'bottom')
      if (!minCard) minCard = card
      maxCard = card
    }

    // Double rAF ensures the browser has committed the layout before measuring
    await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())))

    const currentEl = scroll.querySelector<HTMLElement>('.age-card--current')
    if (currentEl) currentEl.scrollIntoView({ block: 'center' })

    onAgeChange?.(currentAgeYears)
    ioTop.observe(sentinelTop)
    ioBottom.observe(sentinelBottom)
  })

  return wrapper
}

// Re-export so callers don't need to import from date-utils
export { MONTH_NAMES, getMirrorYearForAge, formatMonthYear }
