import { getAgeComponents, pad2, MONTH_NAMES } from './date-utils'

export function renderSidebar(
  birthDate: Date,
  initialViewAge: number,
  currentAgeYears: number,
  birthYear: number,
): {
  el: HTMLElement
  setViewingAge: (age: number) => void
} {
  const el = document.createElement('aside')
  el.id = 'clock'
  el.setAttribute('aria-label', 'Age information')

  // ── Section 1: live clock ────────────────────────────────
  const clockSection = document.createElement('div')
  clockSection.className = 'sidebar-section'
  el.appendChild(clockSection)

  function updateClock() {
    const { years, months, days, hours, mins, secs } = getAgeComponents(birthDate, new Date())
    clockSection.innerHTML = `
      <div class="clock-label">You are</div>
      <div class="clock-row"><span class="clock-num">${years}</span><span class="clock-unit">yr</span></div>
      <div class="clock-row"><span class="clock-num">${months}</span><span class="clock-unit">mo</span></div>
      <div class="clock-row"><span class="clock-num">${days}</span><span class="clock-unit">d</span></div>
      <div class="clock-row"><span class="clock-num">${pad2(hours)}</span><span class="clock-unit">hr</span></div>
      <div class="clock-row"><span class="clock-num">${pad2(mins)}</span><span class="clock-unit">min</span></div>
      <div class="clock-row clock-secs"><span class="clock-num">${pad2(secs)}</span><span class="clock-unit">sec</span></div>
      <div class="clock-label">old today</div>
    `
  }

  updateClock()
  const interval = setInterval(updateClock, 1000)

  // ── Divider ──────────────────────────────────────────────
  const divider = document.createElement('div')
  divider.className = 'sidebar-divider'
  el.appendChild(divider)

  // ── Section 2: viewing panel (updates with scroll) ───────
  const viewingSection = document.createElement('div')
  viewingSection.className = 'sidebar-section sidebar-section--viewing'
  el.appendChild(viewingSection)

  function setViewingAge(age: number) {
    const mirrorYear = birthYear - age
    const monthName = MONTH_NAMES[birthDate.getMonth()]
    const todayYear = birthYear + age

    let verb: string
    let timeRef: string
    if (age < currentAgeYears) {
      verb = 'were'
      timeRef = `in ${todayYear}`
    } else if (age === currentAgeYears) {
      verb = 'are'
      timeRef = 'today'
    } else {
      verb = 'will be'
      timeRef = `in ${todayYear}`
    }

    viewingSection.innerHTML = `
      <div class="clock-label">Viewing</div>
      <div class="viewing-period">${monthName} ${mirrorYear}</div>
      <div class="viewing-sub">You ${verb}</div>
      <div class="viewing-age">${age}</div>
      <div class="viewing-sub">${timeRef}</div>
    `
  }

  setViewingAge(initialViewAge)

  // Cleanup interval when element leaves the DOM
  const observer = new MutationObserver(() => {
    if (!document.contains(el)) {
      clearInterval(interval)
      observer.disconnect()
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })

  return { el, setViewingAge }
}
