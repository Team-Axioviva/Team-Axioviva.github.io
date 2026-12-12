#!/usr/bin/env python3
"""Snapshot GitHub Discussions (Announcements + Show and tell) into the site's
news format.

The Axioviva newsroom does not own its content any more: the source of truth is
the Announcements category and the Show and tell category of the real-time-manim
repository. GitHub serves each category as a public Atom feed whose entries carry
the full post HTML, so this script needs no token, no API and no build service:

    python3 tools/news_from_discussions.py --out news

It reads every feed, tags each entry with its category, writes one Markdown file
per discussion plus ``manifest.json`` in the shape ``assets/js/axioviva.js``
expects. Attachments in the posts are signed, short-lived GitHub URLs, so they are
downloaded into ``media/`` and the Markdown points at the local copies. The same
call runs in the Pages workflow with ``--out _site/news``, so every deploy
refreshes the newsroom from GitHub; if any feed cannot be read the previously
staged snapshot is left untouched and the build still publishes.

No third-party packages: urllib + html.parser only.
"""

from __future__ import annotations

import argparse
import html.parser
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

DISCUSSIONS = "https://github.com/Team-Axioviva/real-time-manim/discussions"
DEFAULT_URL = f"{DISCUSSIONS}/categories/announcements.atom"
USER_AGENT = "axioviva-site-news/1.0 (+https://team-axioviva.github.io/)"

# Both news parts: the GitHub category, its two labels and its feed. The
# manifest carries the same list so the RTM product page can draw the category
# distribution from one file.
FEEDS = (
    {
        "id": "announcements",
        "label": "Announcements",
        "labelZh": "公告",
        "url": f"{DISCUSSIONS}/categories/announcements.atom",
    },
    {
        "id": "show-and-tell",
        "label": "Show and tell",
        "labelZh": "展示与分享",
        "url": f"{DISCUSSIONS}/categories/show-and-tell.atom",
    },
)


# --------------------------------------------------------------------------- #
# A very small HTML → Markdown converter for the subset GitHub emits.
# --------------------------------------------------------------------------- #

BLOCK_TAGS = {"p", "div", "section", "article", "blockquote", "ul", "ol", "li",
              "h1", "h2", "h3", "h4", "h5", "h6", "pre", "hr", "table", "tr"}
VOID_TAGS = {"br", "hr", "img", "input", "meta", "link", "source", "wbr"}


class Node:
    __slots__ = ("tag", "attrs", "children")

    def __init__(self, tag=None, attrs=None):
        self.tag = tag
        self.attrs = dict(attrs or {})
        self.children = []


class TreeBuilder(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].children.append(Node(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].children.append(data)


def _text_of(node) -> str:
    if isinstance(node, str):
        return node
    return "".join(_text_of(c) for c in node.children)


def _inline(node) -> str:
    if isinstance(node, str):
        return re.sub(r"\s+", " ", node)
    tag = node.tag
    inner = "".join(_inline(c) for c in node.children)
    if tag in ("strong", "b"):
        return f"**{inner.strip()}**"
    if tag in ("em", "i"):
        return f"*{inner.strip()}*"
    if tag == "code":
        return f"`{inner.strip()}`"
    if tag == "a":
        href = node.attrs.get("href", "").strip()
        label = inner.strip() or href
        if not href or href.startswith("#"):
            return label
        return f"[{label}]({href})"
    if tag == "img":
        alt = node.attrs.get("alt", "").strip()
        src = node.attrs.get("src", "").strip()
        return f"![{alt}]({src})" if src else ""
    if tag == "br":
        return "\n"
    return inner


def _render(node, depth: int = 0) -> str:
    if isinstance(node, str):
        return re.sub(r"[ \t\r\f\v]+", " ", node)
    tag = node.tag
    if tag in ("root", "div", "section", "article", "body"):
        return "".join(_render(c, depth) for c in node.children)
    if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
        level = int(tag[1])
        body = "".join(_inline(c) for c in node.children).strip()
        return f"\n\n{'#' * level} {body}\n\n"
    if tag == "p":
        body = "".join(_inline(c) for c in node.children).strip()
        return f"\n\n{body}\n\n" if body else ""
    if tag == "blockquote":
        body = _render_all_children(node).strip()
        quoted = "\n".join("> " + line if line else ">" for line in body.splitlines())
        return f"\n\n{quoted}\n\n"
    if tag in ("ul", "ol"):
        items = [li for li in node.children if isinstance(li, Node) and li.tag == "li"]
        lines = []
        for index, li in enumerate(items, start=1):
            body = _render_all_children(li).strip().replace("\n\n", "\n")
            body = re.sub(r"\n{3,}", "\n\n", body)
            marker = "- " if tag == "ul" else f"{index}. "
            lines.append(marker + body.replace("\n", "\n  "))
        return "\n\n" + "\n".join(lines) + "\n\n"
    if tag == "pre":
        code = _text_of(node).rstrip("\n")
        return f"\n\n```\n{code}\n```\n\n"
    if tag == "hr":
        return "\n\n---\n\n"
    if tag == "table":
        rows = []

        def walk(n):
            if isinstance(n, Node):
                if n.tag == "tr":
                    cells = [c for c in n.children if isinstance(c, Node) and c.tag in ("td", "th")]
                    rows.append([_inline_text(c) for c in cells])
                    return
                for c in n.children:
                    walk(c)

        walk(node)
        if not rows:
            return "\n\n"
        width = max(len(r) for r in rows)
        rows = [r + [""] * (width - len(r)) for r in rows]
        head = "| " + " | ".join(rows[0]) + " |"
        sep = "| " + " | ".join(["---"] * width) + " |"
        body = "\n".join("| " + " | ".join(r) + " |" for r in rows[1:])
        return f"\n\n{head}\n{sep}\n{body}\n\n"
    return "".join(_inline(c) for c in node.children)


def _render_all_children(node) -> str:
    return "".join(_render(c) for c in node.children)


def _inline_text(node) -> str:
    return re.sub(r"\s+", " ", _text_of(node)).strip()


def html_to_markdown(source: str) -> str:
    builder = TreeBuilder()
    builder.feed(source or "")
    builder.close()
    text = _render(builder.root)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def plain_text(source: str) -> str:
    builder = TreeBuilder()
    builder.feed(source or "")
    builder.close()
    text = re.sub(r"\s+", " ", _text_of(builder.root)).strip()
    return text


# --------------------------------------------------------------------------- #
# Atom → snapshot
# --------------------------------------------------------------------------- #

def fetch(url: str, timeout: int = 20) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last_error = None
    for context in _tls_contexts():
        try:
            with urllib.request.urlopen(request, timeout=timeout, context=context) as response:
                return response.read()
        except urllib.error.URLError as error:  # certificate problems, offline, 5xx
            last_error = error
            if not _is_certificate_error(error):
                raise
    raise last_error if last_error else RuntimeError("no TLS context available")


def _is_certificate_error(error) -> bool:
    reason = getattr(error, "reason", error)
    return "CERTIFICATE_VERIFY_FAILED" in str(reason).upper()


def _tls_contexts():
    """System bundle first, then the usual fallbacks (macOS python.org installs
    ship without a CA bundle; GitHub-hosted runners are fine with the default)."""
    yield ssl.create_default_context()
    for path in ("/etc/ssl/cert.pem", "/usr/local/etc/openssl/cert.pem",
                 "/opt/homebrew/etc/openssl@3/cert.pem"):
        if os.path.exists(path):
            try:
                yield ssl.create_default_context(cafile=path)
            except Exception:  # noqa: BLE001 - try the next bundle
                pass
    try:
        import certifi  # type: ignore

        yield ssl.create_default_context(cafile=certifi.where())
    except Exception:  # noqa: BLE001 - certifi is optional
        pass


def parse_feed(xml_bytes: bytes):
    import xml.etree.ElementTree as ET

    atom = "{http://www.w3.org/2005/Atom}"
    root = ET.fromstring(xml_bytes)
    entries = []
    for entry in root.findall(f"{atom}entry"):
        link = entry.find(f"{atom}link[@rel='alternate']")
        href = link.get("href") if link is not None else ""
        number = ""
        match = re.search(r"/discussions/(\d+)", href or "")
        if match:
            number = match.group(1)
        published = entry.findtext(f"{atom}published") or entry.findtext(f"{atom}updated") or ""
        updated = entry.findtext(f"{atom}updated") or published
        author = entry.findtext(f"{atom}author/{atom}name") or "Team Axioviva"
        content = entry.findtext(f"{atom}content") or entry.findtext(f"{atom}summary") or ""
        entries.append({
            "number": number,
            "title": (entry.findtext(f"{atom}title") or "").strip(),
            "url": href,
            "published": published,
            "updated": updated,
            "author": author,
            "html": content,
        })
    return entries


def iso_date(value: str) -> str:
    if not value:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        return parsedate_to_datetime(value).strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).strftime("%Y-%m-%d")
    except ValueError:
        return value[:10]


def reading_time(text: str) -> tuple[str, str]:
    words = len(re.findall(r"[A-Za-z0-9']+", text))
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    minutes = max(1, round((words + cjk / 2.2) / 220))
    return f"{minutes} min read", f"约 {minutes} 分钟"


def excerpt_of(text: str, limit: int = 190) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0].rstrip(".,;:")
    return cut + "…"


MAX_IMAGE_BYTES = 8 * 1024 * 1024
IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"}


def mirror_images(markdown: str, slug: str, discussion_url: str, media: dict) -> str:
    """GitHub serves discussion attachments as short-lived signed URLs
    (private-user-images, 5-minute tokens), so a snapshot that keeps the feed
    URL breaks within minutes. Download each attachment into ``media/`` at
    snapshot time and point the Markdown at the mirrored copy; on any failure
    degrade that image to a link to the discussion instead of a broken one."""
    count = 0

    def replace(match):
        nonlocal count
        alt = (match.group(1) or "image").strip()
        src = match.group(2)
        if "private-user-images.githubusercontent.com" not in src:
            return match.group(0)
        count += 1
        ext = os.path.splitext(src.split("?", 1)[0])[1].lower()
        if ext not in IMAGE_TYPES:
            return f"_[{alt} — view it in the discussion]({discussion_url})_"
        name = f"{slug}-{count}{ext}"
        try:
            payload = fetch(src, timeout=30)
        except Exception:  # noqa: BLE001 - fall back to the discussion link
            return f"_[{alt} — view it in the discussion]({discussion_url})_"
        if len(payload) > MAX_IMAGE_BYTES:
            return f"_[{alt} — view it in the discussion]({discussion_url})_"
        media[f"media/{name}"] = payload
        return f"![{alt}](../../news/media/{name})"

    return re.sub(r"!\[([^\]]*)\]\((https?://[^)\s]+)\)", replace, markdown)


def entry_stamp(entry) -> str:
    return entry["published"] or entry["updated"] or ""


def entry_number(entry) -> int:
    try:
        return int(entry["number"])
    except (TypeError, ValueError):
        return 0


def build_snapshot(entries, limit: int, mirror: bool = True):
    posts = []
    files = {}
    ordered = sorted(entries, key=lambda e: (entry_stamp(e), entry_number(e)),
                     reverse=True)[:limit]
    for index, entry in enumerate(ordered):
        if entry["number"]:
            slug = f"discussion-{entry['number']}"
        else:
            title_slug = re.sub(r"[^a-z0-9]+", "-", entry["title"].lower()).strip("-")[:60]
            slug = f"{entry['category']}-{title_slug}"
        markdown = html_to_markdown(entry["html"])
        if mirror:
            markdown = mirror_images(markdown, slug, entry["url"], files)
        body = markdown or "_No description in the announcement._"
        plain = plain_text(entry["html"])
        reading_en, reading_zh = reading_time(plain)
        files[f"discussions/{slug}.md"] = f"# {entry['title']}\n\n{body}\n"
        posts.append({
            "slug": slug,
            "lang": "all",
            "date": iso_date(entry["published"]),
            "category": entry["category"],
            "categoryLabel": entry["categoryLabel"],
            "categoryLabelZh": entry["categoryLabelZh"],
            "reading": reading_en,
            "readingZh": reading_zh,
            "author": entry["author"],
            "title": entry["title"],
            "excerpt": excerpt_of(plain) or entry["title"],
            "file": f"discussions/{slug}.md",
            "url": entry["url"],
            "featured": index == 0,
        })
    counts = {}
    for post in posts:
        counts[post["category"]] = counts.get(post["category"], 0) + 1
    categories = [
        {
            "id": feed["id"],
            "label": feed["label"],
            "labelZh": feed["labelZh"],
            "url": feed["url"].removesuffix(".atom"),
            "count": counts.get(feed["id"], 0),
        }
        for feed in FEEDS
    ]
    manifest = {
        "source": DEFAULT_URL,
        "sources": [feed["url"] for feed in FEEDS],
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "generated": True,
        "categories": categories,
        "posts": posts,
    }
    return manifest, files


def write_snapshot(out_dir: str, manifest, files) -> None:
    os.makedirs(out_dir, exist_ok=True)
    discussions_dir = os.path.join(out_dir, "discussions")
    media_dir = os.path.join(out_dir, "media")
    os.makedirs(discussions_dir, exist_ok=True)
    os.makedirs(media_dir, exist_ok=True)

    expected = set()
    for name, content in files.items():
        path = os.path.join(out_dir, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if isinstance(content, bytes):
            with open(path, "wb") as handle:
                handle.write(content)
        else:
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(content)
        expected.add(os.path.basename(name))

    for name in os.listdir(discussions_dir):
        if name.endswith(".md") and name not in expected:
            os.remove(os.path.join(discussions_dir, name))
    for name in os.listdir(media_dir):
        if name not in expected:
            os.remove(os.path.join(media_dir, name))

    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", default="news", help="folder to write manifest.json + discussions/ into")
    parser.add_argument("--limit", type=int, default=30, help="maximum discussions to keep")
    parser.add_argument("--check", action="store_true", help="fetch and report, write nothing")
    args = parser.parse_args()

    collected = []
    try:
        for feed in FEEDS:
            payload = fetch(feed["url"])
            for entry in parse_feed(payload):
                entry["category"] = feed["id"]
                entry["categoryLabel"] = feed["label"]
                entry["categoryLabelZh"] = feed["labelZh"]
                collected.append(entry)
    except Exception as error:  # noqa: BLE001 - the build must survive a feed outage
        print(f"warning: could not read the discussions feeds: {error}", file=sys.stderr)
        print("warning: keeping the staged snapshot", file=sys.stderr)
        return 0

    if not collected:
        print("warning: the discussions feeds are empty; keeping the staged snapshot",
              file=sys.stderr)
        return 0

    manifest, files = build_snapshot(collected, args.limit, mirror=not args.check)
    categories = "\n".join(f"  {cat['label']}: {cat['count']}" for cat in manifest["categories"])
    titles = "\n".join(f"  - {p['date']}  [{p['categoryLabel']}] {p['title']}"
                       for p in manifest["posts"])
    if args.check:
        print(f"{len(manifest['posts'])} discussion(s):\n{categories}\n{titles}")
        return 0

    write_snapshot(args.out, manifest, files)
    print(f"{len(manifest['posts'])} discussion(s) -> {args.out}\n{categories}\n{titles}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
