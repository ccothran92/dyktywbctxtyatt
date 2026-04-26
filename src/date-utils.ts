export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function getMirrorDate(birthDate: Date, today: Date): Date {
  const ageMs = today.getTime() - birthDate.getTime()
  return new Date(birthDate.getTime() - ageMs)
}

/**
 * Current age in whole completed years (calendar-aware).
 * Accounts for whether the birthday has passed this calendar year.
 */
export function getCurrentAgeYears(birthDate: Date, today: Date): number {
  let age = today.getFullYear() - birthDate.getFullYear()
  const hadBirthday =
    today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate())
  if (!hadBirthday) age--
  return Math.max(0, age)
}

/**
 * Mirror year for a given age: the year that is `ageYears` years before the birth year.
 * This is the year component of the mirror date on your Nth birthday.
 */
export function getMirrorYearForAge(birthYear: number, ageYears: number): number {
  return birthYear - ageYears
}

/** Format as "April 15, 1954" */
export function formatFullDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** Format as "April 1954" */
export function formatMonthYear(monthName: string, year: number): string {
  return `${monthName} ${year}`
}

/** Precise age breakdown from birthDate to now (for the live clock). */
export function getAgeComponents(birthDate: Date, now: Date) {
  let years = now.getFullYear() - birthDate.getFullYear()
  let months = now.getMonth() - birthDate.getMonth()
  let days = now.getDate() - birthDate.getDate()

  if (days < 0) {
    months--
    const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0)
    days += prevMonth.getDate()
  }
  if (months < 0) {
    years--
    months += 12
  }

  const totalMs = now.getTime() - birthDate.getTime()
  const totalSecs = Math.floor(totalMs / 1000)
  const hours = Math.floor((totalSecs % 86400) / 3600)
  const mins = Math.floor((totalSecs % 3600) / 60)
  const secs = totalSecs % 60

  return { years, months, days, hours, mins, secs }
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}
