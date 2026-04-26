# Did You Know That You Were Born Closer to X Than to Today?

A single-page web app that puts your age in uncomfortable historical perspective.

## The idea

Enter your birthdate. The app calculates your **mirror date** — the point in history that is exactly as far before your birth as today is after it. If you're 36 years old, your mirror date is 36 years before you were born.

Then it asks: *did you know you were born closer to [that moment in history] than you are to the present day?*

## How it works

The math is simple:

```
mirror date = your birthday − (today − your birthday)
            = 2 × birthday − today
```

For someone born in April 1990, today in 2026, the mirror date lands in **April 1954** — the year of the first nuclear-powered submarine, the Army-McCarthy hearings, and the fall of French Indochina. Events that feel like ancient history, yet are closer to your birth than the present day is.

## What you see

- A **scrollable feed** of historical events organized by age. The center card is your current age and its mirror date. Scroll up to see what the mirror looked like when you were younger; scroll down to see where it will land as you get older.
- **Wikipedia photos** pulled from the articles behind major events, mixed into the feed as full-width hero images and side thumbnails.
- A **live age clock** on the right, ticking to the second.
- A second panel that updates as you scroll, showing which age and mirror period you're currently reading about.

## Data source

All historical events come from Wikipedia's month/year articles (e.g. *April 1954*) via the MediaWiki API. Photos are pulled from Wikipedia article summaries. No backend — everything runs in the browser.

## Stack

- TypeScript + Vite (vanilla, no framework)
- Wikipedia MediaWiki API + REST Summary API
- Static output, deployable to GitHub Pages

## Development

```bash
npm install
npm run dev
```

```bash
npm run build    # production build → dist/
npm run deploy   # push to GitHub Pages
```
