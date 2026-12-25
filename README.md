# Team Axioviva — org website

The org site for **Team Axioviva**, served at `https://team-axioviva.github.io/`.
A white-light editorial build in the visual family of the Real-time-manim
product page: same unit scale, side margin, rhythm and serif display ladder,
inverted to paper white.

## Pages

| File | Page |
|---|---|
| `index.html` | Root language router — sends the visitor to `websites/en_US/` or `websites/zh-CN/` from `navigator.language`, remembers the choice |
| `websites/en_US/index.html` | Home — Team Axioviva, Our Mission, Real-time-manim, Manteraction, News band, links band |
| `websites/en_US/links.html` | Links — every destination (products, code, team) |
| `websites/en_US/news.html` | News — newsroom masthead, featured story, the announcements index and the show-and-tell index, in-page article reader |
| `websites/en_US/contact.html` | Contact — the team's shared email, and the GitHub channels (discussions, issues, organization) |
| `websites/en_US/people.html` | People — the two core members and what each built, then the acknowledgements list (thanks "for …") |
| `websites/zh-CN/` | The same five pages in Simplified Chinese (`index.html`, `links.html`, `news.html`, `contact.html`, `people.html`) |

News comes from **GitHub Discussions**. Two categories of
`Team-Axioviva/real-time-manim` are the source of truth — **Announcements** and
**Show and tell** — and `tools/news_from_discussions.py` reads both categories'
public Atom feeds (full post HTML, no token and no API key), converts each entry
to Markdown and writes `news/manifest.json` + `news/discussions/<slug>.md`. Each
post carries its category, so the newsroom renders the two parts as separate
indexes and the RTM product page can draw the category distribution from the same
manifest. The Pages workflow runs it on every deploy, so posting in either
category is the whole publishing step — the site catches up on the next push (or
a manual run). The workflow also runs on a three-hour schedule
(`17 */3 * * *`), rebuilding and redeploying from both feeds, so new posts land
without a push; the newsroom and the home band then re-fetch the manifest every
ten minutes and whenever the tab returns, so a page left open picks up new posts
too. The home page carries a compact version of the same two-part
news: a category-distribution strip plus the latest three posts per category
(`homeNews()` in `axioviva.js`), with the head and All-news link static so the
band still points at the newsroom without JS. The committed copy is a snapshot,
and the fallback if a feed is
unreachable: if either feed cannot be read the staged snapshot is left untouched
and the build still publishes. Discussion attachments arrive as short-lived
signed URLs (five-minute tokens), so the script downloads them into
`news/media/` during the snapshot and rewrites the Markdown to the local copy;
an attachment that cannot be mirrored degrades to a link to its discussion
instead of a broken image. The newsroom itself still fetches the manifest
plus one note at a time, renders it in place and keeps `?post=<slug>` in the URL.

Both homepages now carry final copy. The links pages and the newsroom still
carry placeholder text until their final copy lands.
Section labels, product names and destinations are real.

## Structure

```text
index.html              Language router (root)
websites/en_US/         English edition: index.html, links.html, news.html, contact.html, people.html
websites/zh-CN/         Simplified Chinese edition: the same five pages
news/
  manifest.json         News list — announcements + show-and-tell (generated)
  discussions/*.md      One Markdown file per discussion (generated snapshot)
  media/*               Images mirrored out of the feed at snapshot time (generated)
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
- People: `people.html` in both editions — masthead (`People` / `核心人员`), then a `dir-group` Core members (`02`) whose `.people-grid` lays the two `.person` cards two-up above 900 px (gutter-centred hairline like `.feature`) and one-up below, then a `dir-group` Acknowledgements (`05`) of `.thanks-row` lines that read "name — for …" in English (the zh page carries the original Chinese wording). Both lists are `[data-reveal]` groups whose `.person` / `.thanks-row` children land one at a time on the reveal script's `--d` stagger (i × 140 ms).
- Every page is a classic `defer` script; no build step.
- Cross-links: the nav's `Real-time-manim` entry (desktop `.taskbar-nav` and
  compact `.taskbar-sub`, every page) opens the locale-matched product page —
  `real-time-manim_website/pages/en_US/real_time_manim.html` from the English
  edition, `.../pages/zh_CN/real_time_manim.html` from the Chinese one — while the
  homepage hero CTA and the section's own link keep the in-page anchor. The zh
  edition's product links (home section, links row, three footers) point at the
  zh product page. The Gallary page is offline (404): its links are gone from
  both editions and Team-Axioviva/RTM-Gallery is the gallery of record. The
  product page links back here: its Axioviva mark (hero social pill + sticky
  banner) opens the locale's homepage, and its Manteraction entry opens
  `#manteraction` on this site.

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

Pushing to `main` runs `.github/workflows/pages.yml`, which stages `index.html`,
`websites/`, `assets/` and `news/` and deploys to GitHub Pages. Pages must be enabled for the
repository; on a **private** repository GitHub Pages requires a paid plan, so
the repository is expected to be public.
