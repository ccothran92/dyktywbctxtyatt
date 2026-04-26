export function renderLanding(onSubmit: (birthDate: Date) => void): HTMLElement {
  const el = document.createElement('div')
  el.id = 'landing'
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
    </div>
  `

  const form = el.querySelector<HTMLFormElement>('#landing-form')!
  const input = el.querySelector<HTMLInputElement>('#birthdate-input')!
  const errorEl = el.querySelector<HTMLParagraphElement>('#landing-error')!

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    errorEl.textContent = ''

    const val = input.value
    if (!val) {
      errorEl.textContent = 'Please enter your birthdate.'
      return
    }

    const parsed = new Date(val + 'T00:00:00')
    if (isNaN(parsed.getTime())) {
      errorEl.textContent = 'Invalid date. Please try again.'
      return
    }
    if (parsed >= new Date()) {
      errorEl.textContent = 'Please enter a date in the past.'
      return
    }

    onSubmit(parsed)
  })

  return el
}
