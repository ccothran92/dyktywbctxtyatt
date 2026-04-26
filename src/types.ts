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
