# Team Axioviva — org website

The org site for **Team Axioviva**, served at `https://team-axioviva.github.io/`.
A white-light editorial build in the visual family of the Real-time-manim
product page: same unit scale, side margin, rhythm and serif display ladder,
inverted to paper white.

## Pages

| File | Page |
|---|---|
| `index.html` | Root language router — sends the visitor to `websites/en_US/` or `websites/zh-CN/` from `navigator.language`, remembers the choice |
| `websites/en_US/index.html` | Home — Team Axioviva, Our Mission, Real-time-manim, Manteraction, links band |
| `websites/en_US/links.html` | Links — every destination (products, code, team) |
| `websites/en_US/news.html` | News — newsroom masthead, featured story, filterable index, in-page article reader |
| `websites/zh-CN/` | The same three pages in Simplified Chinese (`index.html`, `links.html`, `news.html`) |

News comes from **GitHub Discussions**. The Announcements category of
`Team-Axioviva/real-time-manim` is the source of truth: `tools/news_from_discussions.py`
reads that category's public Atom feed (full post HTML, no token and no API key),
converts each entry to Markdown and writes `news/manifest.json` + `news/discussions/<slug>.md`.
The Pages workflow runs it on every deploy, so posting an announcement is the whole
publishing step — the site catches up on the next push (or a manual run). The committed
copy is a snapshot, and the fallback if the feed is unreachable. The newsroom itself
still fetches the manifest plus one note at a time, renders it in place and keeps
`?post=<slug>` in the URL.

The English homepage now carries final copy. The links page, the newsroom and
the zh-CN edition still carry placeholder text until their final copy lands.
Section labels, product names and destinations are real.

## Structure

```text
index.html              Language router (root)
websites/en_US/         English edition: index.html, links.html, news.html
websites/zh-CN/         Simplified Chinese edition: index.html, links.html, news.html
news/
  manifest.json         Announcement list (generated from the Discussions feed)
  discussions/*.md      One Markdown file per announcement (generated snapshot)
tools/
  news_from_discussions.py   Feed -> snapshot; the same call runs in CI
assets/
  css/axioviva.css      One stylesheet for every page
  js/axioviva.js        One classic (non-module) script; every feature guards on its element
  images/               Logo mark, wordmark (transparent), favicons
.github/workflows/pages.yml
```

## Design notes

- Tokens mirror the Real-time-manim page: `--unit`, `--pad`, `--gutter`,
  `--section-y`, `--display`, `--heading`, `--body`, `--lead`, `--measure`.
- One content column per page: `--pad` (clamp 20px…150px) is the minimum side
  margin; on top of it `--page` (1400px) caps the column and `--page-x` grows
  the margins past it, so every page and the hero share one right edge at any
  width (unchanged ≤1590px, margins 155px at 1710, 260px at 1920).
- Type: Times New Roman display + UI monospace labels. The zh edition swaps in
  Songti SC for CJK body/heads, but Latin-only display text (the hero title)
  stays on the Times stack, so the big title is identical in both locales.
  No webfonts, no CDN — the site works offline and on restricted networks.
- Motion: hero mask reveal, pointer-leaning dot field, pipeline band
  (Python → C → Vulkan wires), scroll reveals — the section heads converge
  (title slides right from the left, lead slides left from the right), the
  feature trio lands one card at a time, 0.14 s apart — the mission copy is
  typed out by three parallel cursors (characters revealed in place so
  nothing reflows, one blinking caret per stream, plain text restored when
  all three finish) — news filters. `prefers-reduced-motion` shows the final
  state (no type-out, no frame dots).
- Every page is a classic `defer` script; no build step.

## Media

The Real-time-manim section plays `assets/videos/thurston-corrugation.mp4` — the
RTM-Gallery master (`thurston_eversion_cycle.mp4`, 1920×1080 60 fps) re-encoded for
the web: H.264 CRF 23, full range preserved, `+faststart`, silent, 2.8 MB, 30 s loop.
Poster: `thurston-corrugation-poster.jpg` (frame at 23 s, the corrugation peak).
The loop autoplays only on wide viewports without `prefers-reduced-motion`, pauses
off-screen and carries a Play/Pause control; the master stays untouched in the gallery.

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
