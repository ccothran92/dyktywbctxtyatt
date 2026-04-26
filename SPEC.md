# SPEC — Did You Know That You Were Born Closer to X Than to Today?

## Concept

Given a user's birthdate, compute the **mirror date** — the day equidistant between their birth and today. Surface Wikipedia historical events from that date. The punchline:

> *"Did you know you were born closer to [that day in history] than you are to the present day?"*

---

## Core Calculation

```
mirrorDate = birthDate - (today - birthDate)
           = 2 × birthDate − today
```

**Example:**
- Birthdate: April 25, 1990
- Today: April 25, 2026
- Age: 13,149 days
- Mirror date: **April 25, 1954**

The mirror date is always exactly as many days before the birth as today is after it.

---

## Tech Stack

| Layer       | Choice                                 |
|-------------|----------------------------------------|
| Language    | TypeScript (strict mode)               |
| Build tool  | Vite 5                                 |
| UI          | Vanilla DOM (no framework)             |
| Data        | Wikipedia On This Day REST API (CORS-safe, no backend) |
| Deploy      | GitHub Pages (static, base: `/dyktywbctxtyatt/`) |

**Bundle size:** ~8.4 kB JS + ~5.1 kB CSS (gzipped: ~4.6 kB total)

---

## Data Source

```
GET https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/{month}/{day}
```

- Returns events for every year in Wikipedia for a given month/day combination.
- Supports CORS — safe to call directly from the browser.
- Cached in memory per month/day key to avoid duplicate requests on back-scroll.

---

## File Structure

```
dyktywbctxtyatt/
  index.html              Root HTML shell
  vite.config.ts          Vite config (base path for GH Pages)
  tsconfig.json           TypeScript config (strict, ESNext)
  package.json
  SPEC.md                 This document
  src/
    main.ts               Entry point — wires landing ↔ feed
    types.ts              Shared TypeScript interfaces
    date-utils.ts         Mirror date, day arithmetic, labels, age components
    wikipedia.ts          Wikipedia API client + in-memory cache
    landing.ts            Full-screen date input UI
    clock.ts              Live ticking age counter (updates every second)
    feed.ts               Infinite scroll feed with IntersectionObserver
    style.css             Editorial aesthetic (serif, off-white, warm gold)
```

---

## UI Layout

### Landing Screen

Full-screen, vertically centered. Fades out on submit.

```
┌────────────────────────────────────────┐
│                                        │
│   Did you know you were born closer    │
│   to history than you think?           │
│                                        │
│          When were you born?           │
│          [  MM / DD / YYYY  ]          │
│                [Discover]              │
│                                        │
└────────────────────────────────────────┘
```

- Validation: rejects future dates. Accepts all past dates.
- No localStorage — always shows the entry screen on load.

### Feed Screen

```
┌────────────────────────────────────────────────────┬────────────────┐
│ STICKY HEADER (always visible)                     │                │
│ Did you know you were born closer to [date]        │  You are:      │
│ than you are to today?                             │                │
├────────────────────────────────────────────────────│  36            │
│ ↑ [sentinel — load earlier day on approach]        │  yr            │
│                                                    │  0             │
│ ── April 16 ────────────────────────────────────   │  mo            │
│   1912 — Event on April 16                         │  0             │
│   2003 — Another event                             │  d             │
│                                                    │  04            │
│ ★ APRIL 15 — YOUR MIRROR DATE ★                    │  hr            │
│ ▶ 1954 — [mirror-year event, highlighted]          │  22            │
│   1912 — Titanic departs Southampton               │  min           │
│   1989 — Another historical event                  │  07            │
│                                                    │  sec ▶         │
│ ── April 14  ·  a few days later ──────────────    │  (ticking)     │
│   1865 — Lincoln assassinated                      │                │
│                                                    │                │
│ ── March 15  ·  a few weeks later ─────────────    │                │
│                                                    │                │
│ ═══════════════════════════════════════════════    │                │
│  ★  November 3, 1990                               │                │
│     And then you were born.                        │                │
│ ═══════════════════════════════════════════════    │                │
└────────────────────────────────────────────────────┴────────────────┘
```

---

## Feed Behavior

### Scroll model
- **Scroll up** → load earlier days (deeper into history). No upper bound.
- **Scroll down** → load later days, approaching the user's birthdate.
- Hard wall at birthdate: "And then you were born."

### Load trigger
Two `IntersectionObserver`s watch invisible sentinel elements (top and bottom of the scroll container). When a sentinel enters the viewport (+ 200 px root margin), the adjacent day is fetched and inserted.

### Scroll-position stability on prepend
When prepending earlier days at the top, the scroll container's `overflow-anchor: none` is set, and the scrollTop is adjusted by the height of the inserted element to prevent content jumping.

### Memory cache
`Map<"MM-DD", WikiEvent[]>` — days are fetched once and never re-requested.

---

## Day Sections

Each day is a `<section>` containing:
1. A **header** with the date and (if below mirror date) a qualitative label
2. A list of **event rows** — each showing year + text + Wikipedia link

### Mirror date section
- Warm background tint (`#f0ebe0`)
- Starred header
- Events sorted: mirror-year events (±5 years) first, highlighted in gold; then all others ascending by year

### Labels below mirror date

| Gap from mirror date | Label shown         |
|----------------------|---------------------|
| 1–6 days             | *a few days later*  |
| 7–27 days            | *a few weeks later* |
| 28–89 days           | *a few months later*|
| 90+ days             | *several months later*|

### Birth wall
A distinct visual barrier at the user's birthdate. The feed stops here.

---

## Right Sidebar — Live Age Clock

Fixed to the right side of the viewport. Updates every second via `setInterval(1000)`.

Displays: **years / months / days / hours / minutes / seconds** since birth.

Precision: calendar-aware year/month calculation, exact millisecond arithmetic for hours/mins/secs. Seconds are colored in the accent color to emphasize ticking.

---

## Visual Style

| Property    | Value                                 |
|-------------|---------------------------------------|
| Background  | `#faf8f5` (warm off-white)           |
| Mirror bg   | `#f0ebe0`                            |
| Text        | `#1a1a1a`                            |
| Muted text  | `#666`                               |
| Accent      | `#8b6914` (warm gold)                |
| Accent bg   | `#f5edda`                            |
| Borders     | `1px solid #ddd`                     |
| Body font   | Georgia, Times New Roman, serif      |
| UI font     | system-ui, sans-serif                |

---

## Error Handling

- **Future date input** → inline validation error, form stays open.
- **API fetch failure** → inline "Could not load events" message with a Retry button. Does not break the rest of the feed.
- **No events for a day** → "No events recorded for this date." placeholder.

---

## Deployment

```bash
npm run build        # tsc + vite build → dist/
npm run deploy       # gh-pages -d dist  (requires gh-pages package)
```

GitHub Pages serves from the `gh-pages` branch. Vite base path: `/dyktywbctxtyatt/`.

---

## Verification Checklist

- [ ] Enter birthdate → mirror date is arithmetically correct (`2×birth − today`)
- [ ] Mirror date section is centered/visible on load
- [ ] Scroll up 10+ days → events load, no duplicate API calls (check network tab)
- [ ] Scroll down to birthdate → birth wall appears, no further scrolling
- [ ] Age clock ticks every second, values match expected age
- [ ] Mirror-year events appear first and are highlighted in gold
- [ ] Days below mirror date show qualitative labels
- [ ] API error → retry button appears, feed continues loading other days
- [ ] `npm run build` produces clean static output
- [ ] Site works on GitHub Pages via `/dyktywbctxtyatt/` base path
