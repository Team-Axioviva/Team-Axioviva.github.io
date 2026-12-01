# Team Axioviva — org website

The org site for **Team Axioviva**, served at `https://team-axioviva.github.io/`.
A white-light editorial build in the visual family of the Real-time-manim
product page: same unit scale, side margin, rhythm and serif display ladder,
inverted to paper white.

## Pages

| File | Page |
|---|---|
| `index.html` | Home — Team Axioviva, Our Mission, Real-time-manim, Manteraction, news teaser, links band |
| `links.html` | Links — every destination (products, code, team) |
| `news.html` | News — newsroom masthead, featured story, filterable index |

All body copy is **Lorem ipsum placeholder** until final text lands. Section
labels, product names and destinations are real.

## Structure

```text
index.html            Home
links.html            Directory
news.html             Newsroom
assets/
  css/axioviva.css    One stylesheet for the three pages
  js/axioviva.js      One classic (non-module) script; every feature guards on its element
  images/             Logo lockup, mark, wordmark (transparent), favicons
.github/workflows/pages.yml
```

## Design notes

- Tokens mirror the Real-time-manim page: `--unit`, `--pad`, `--gutter`,
  `--section-y`, `--display`, `--heading`, `--body`, `--lead`, `--measure`.
- Type: Times New Roman display + UI monospace labels. No webfonts, no CDN —
  the site works offline and on restricted networks.
- Motion: hero mask reveal, pointer-leaning dot field, live wireframe stage
  (Real-time-manim), pointer-displaced dot grid (Manteraction), scroll reveals,
  ticker, news filters. `prefers-reduced-motion` shows the final state.
- Every page is a classic `defer` script; no build step.

## Local preview

```bash
python3 -m http.server 8137
# http://127.0.0.1:8137/index.html
```

## Deploy

Pushing to `main` runs `.github/workflows/pages.yml`, which stages the three
pages plus `assets/` and deploys to GitHub Pages. Pages must be enabled for the
repository; on a **private** repository GitHub Pages requires a paid plan, so
the repository is expected to be public.
