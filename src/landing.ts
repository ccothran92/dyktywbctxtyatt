import type { AnalysisMode } from './modes/types'

export function renderLanding(
  modes: AnalysisMode[],
  onSubmit: (birthDate: Date, mode: AnalysisMode) => void,
): HTMLElement {
  const el = document.createElement('div')
  el.id = 'landing'

  const modesHtml = modes.map((m, i) => `
    <label class="mode-option">
      <input type="radio" name="mode" value="${m.id}" ${i === 0 ? 'checked' : ''} />
      <div class="mode-option-card">
        <div class="mode-option-label">${m.label}</div>
        <div class="mode-option-desc">${m.description}</div>
      </div>
    </label>
  `).join('')

  el.innerHTML = `
    <div class="landing-inner">
      <h1 class="landing-title">Did you know<br>you were born closer<br>to history than you think?</h1>
      <p class="landing-sub">Enter your birthdate to find out.</p>
      <form class="landing-form" id="landing-form">
        <input
          type="date"
          id="birthdate-input"
          name="birthdate"
          required
          max="${new Date().toISOString().split('T')[0]}"
          aria-label="Your birthdate"
        />
        <button type="submit">Discover</button>
      </form>
      <p class="landing-error" id="landing-error" aria-live="polite"></p>
      ${modes.length > 1 ? `
        <div class="mode-selector" role="group" aria-label="Analysis mode">
          <div class="mode-selector-label">Mode</div>
          <div class="mode-options">${modesHtml}</div>
        </div>` : ''}
    </div>
  `

  const form = el.querySelector<HTMLFormElement>('#landing-form')!
  const input = el.querySelector<HTMLInputElement>('#birthdate-input')!
  const errorEl = el.querySelector<HTMLParagraphElement>('#landing-error')!

  form.addEventListener('submit', e => {
    e.preventDefault()
    errorEl.textContent = ''

    const val = input.value
    if (!val) { errorEl.textContent = 'Please enter your birthdate.'; return }

    const parsed = new Date(val + 'T00:00:00')
    if (isNaN(parsed.getTime())) { errorEl.textContent = 'Invalid date. Please try again.'; return }
    if (parsed >= new Date()) { errorEl.textContent = 'Please enter a date in the past.'; return }

    const selectedId = (el.querySelector<HTMLInputElement>('input[name="mode"]:checked'))?.value ?? modes[0].id
    const selectedMode = modes.find(m => m.id === selectedId) ?? modes[0]

    onSubmit(parsed, selectedMode)
  })

  return el
}
