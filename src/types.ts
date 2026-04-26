export interface MonthEvent {
  /** e.g. "April" */
  month: string
  /** Day of month, e.g. 3 */
  day: number
  /** Cleaned plain-text description */
  text: string
  /** Link to the primary Wikipedia article for this event, if available */
  wikiUrl?: string
}

export interface AppState {
  birthDate: Date
  /** Exact mirror date for today: birthDate - (today - birthDate) */
  mirrorDate: Date
  /** Current whole years of age */
  currentAgeYears: number
  /** Birth month name, e.g. "April" */
  birthMonthName: string
  /** Birth year, e.g. 1990 */
  birthYear: number
}
