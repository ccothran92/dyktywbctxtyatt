import './style.css'
import { renderLanding } from './landing'
import { renderFeed } from './feed'
import { renderSidebar } from './clock'
import { getMirrorDate, getCurrentAgeYears, MONTH_NAMES } from './date-utils'
import { v2Mode } from './modes/v2'
import type { AnalysisMode } from './modes/types'
import type { AppState } from './types'

const MODES: AnalysisMode[] = [v2Mode]

const app = document.getElementById('app')!

function showFeed(birthDate: Date, mode: AnalysisMode): void {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const currentAgeYears = getCurrentAgeYears(birthDate, today)
  const birthYear = birthDate.getFullYear()

  const state: AppState = {
    birthDate,
    mirrorDate: getMirrorDate(birthDate, today),
    currentAgeYears,
    birthMonthName: MONTH_NAMES[birthDate.getMonth()],
    birthYear,
  }

  const landing = app.querySelector('#landing')
  if (landing) {
    landing.classList.add('landing--exit')
    setTimeout(() => {
      app.innerHTML = ''

      const { el: sidebar, setViewingAge } = renderSidebar(
        birthDate,
        currentAgeYears,
        currentAgeYears,
        birthYear,
      )

      const feed = renderFeed(mode, state, setViewingAge)
      app.appendChild(feed)

      const layout = feed.querySelector('#feed-layout')
      if (layout) layout.appendChild(sidebar)
    }, 400)
  }
}

app.innerHTML = ''
app.appendChild(renderLanding(MODES, showFeed))
