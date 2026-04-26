import type { AppState } from '../types'

/**
 * Minimum data every card must expose so the feed shell can manage scroll,
 * position tracking, and the birth wall boundary — without knowing anything
 * about what the card actually contains.
 */
export interface CardBase {
  /** Integer age this card represents. Drives sidebar tracking. */
  age: number
  /** Stable unique key (e.g. "v1-36"). Used to avoid duplicate loads. */
  key: string
}

export interface LoadMoreResult {
  cards: CardBase[]
  /** True when this direction is permanently exhausted (e.g. age < 1). */
  exhausted: boolean
}

/**
 * Contract every analysis mode must satisfy.
 *
 * The feed shell owns: DOM layout, scroll position, IntersectionObserver,
 * the birth wall, and the onAgeChange callback.
 *
 * Each mode owns: what data to fetch, how to structure it, how to render it,
 * and any async enhancements (photos, tab interactivity, etc.).
 */
export interface AnalysisMode {
  readonly id: string
  /** Short label shown in the mode selector on the landing screen. */
  readonly label: string
  /** One-sentence description shown below the label. */
  readonly description: string

  /**
   * Returns the initial set of cards to display, centered on the current age.
   * Called once on feed mount. May return more than one card (e.g. a small
   * context window) but typically returns just the current-age card.
   */
  getInitialCards(state: AppState): Promise<CardBase[]>

  /**
   * Returns the next batch of cards to prepend (earlier) or append (later).
   * The feed calls this when the scroll sentinel comes into view.
   * `cursor` is the outermost card currently in the feed.
   */
  loadMore(
    direction: 'earlier' | 'later',
    cursor: CardBase,
    state: AppState,
  ): Promise<LoadMoreResult>

  /**
   * Renders a card into a DOM element synchronously.
   * Must NOT perform async work here — use afterMount for that.
   */
  renderCard(card: CardBase, state: AppState): HTMLElement

  /**
   * Optional. Called immediately after the rendered element is inserted into
   * the live DOM. Use for async data fetching, photo injection, event listeners,
   * or anything that requires the element to be measurable/visible.
   */
  afterMount?(card: CardBase, el: HTMLElement, state: AppState): void | Promise<void>

  /**
   * Whether more cards can be loaded in the given direction beyond `cursor`.
   * The feed uses this to decide when to render the birth wall / end marker.
   */
  canLoadMore(direction: 'earlier' | 'later', cursor: CardBase): boolean
}
