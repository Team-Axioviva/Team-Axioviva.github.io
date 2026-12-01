# Team Axioviva — org website

The org site for **Team Axioviva**, served at `https://team-axioviva.github.io/`.
A white-light editorial build in the visual family of the Real-time-manim
product page: same unit scale, side margin, rhythm and serif display ladder,
inverted to paper white.

## Pages

| File | Page |
|---|---|
| `index.html` | Root language router — sends the visitor to `websites/en_US/` or `websites/zh-CN/` from `navigator.language`, remembers the choice |
| `websites/en_US/index.html` | Home — Team Axioviva, Our Mission, Real-time-manim, Manteraction, news teaser, links band |
| `websites/en_US/links.html` | Links — every destination (products, code, team) |
| `websites/en_US/news.html` | News — newsroom masthead, featured story, filterable index, in-page article reader |
| `websites/zh-CN/` | The same three pages in Simplified Chinese (`index.html`, `links.html`, `news.html`) |

News is **file-driven**, like the RTM wiki: `news/manifest.json` lists the stories,
`news/en/*.md` and `news/zh-CN/*.md` hold the Markdown, and the page fetches the
manifest plus one note at a time, renders it in place and keeps `?post=<slug>` in
the URL. Adding a story = drop a `.md` file in the language folder and add an
entry to the manifest (slug, date, category, title, excerpt, file, `featured`).

All body copy is **Lorem ipsum placeholder** until final text lands. Section
labels, product names and destinations are real.

## Structure

```text
index.html              Language router (root)
websites/en_US/         English edition: index.html, links.html, news.html
websites/zh-CN/         Simplified Chinese edition: index.html, links.html, news.html
news/
  manifest.json         Story list (slug, lang, date, category, title, excerpt, file)
  en/*.md               English stories
  zh-CN/*.md            Chinese stories
assets/
  css/axioviva.css      One stylesheet for every page
  js/axioviva.js        One classic (non-module) script; every feature guards on its element
  images/               Logo mark, wordmark (transparent), favicons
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
# http://127.0.0.1:8137/                      language router
# http://127.0.0.1:8137/websites/en_US/         English edition
# http://127.0.0.1:8137/websites/zh-CN/         Chinese edition
```

## Deploy

Pushing to `main` runs `.github/workflows/pages.yml`, which stages the three
pages plus `assets/` and deploys to GitHub Pages. Pages must be enabled for the
repository; on a **private** repository GitHub Pages requires a paid plan, so
the repository is expected to be public.
