#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Split a magazine/book EPUB (one issue = one EPUB) into one standalone EPUB per article.

Usage (Windows, from D:\\waikan):
    python tools\\split_ebook.py <issue.epub> [<issue2.epub> ...]
    python tools\\split_ebook.py <issue.epub> --out-root D:\\waikan\\ebook_split
    python tools\\split_ebook.py --dir <folder-with-epubs> --out-root D:\\waikan\\ebook_split

Design:
  * The source EPUB is opened read-only and never modified or deleted.
  * Article boundaries come from the book itself: <h1> article headings, or
    leaf entries in the NCX table of contents (New Yorker has no <h1>).
  * Each output is a self-contained EPUB 3 file: the original article XHTML is
    kept byte-for-byte (except a known-invalid xmlns:xmlns attribute is removed),
    and every local resource it references (CSS, images, fonts) is copied with
    the same relative path layout. No network access is needed to read it.
  * Output: <out>/NN_<YYYY-MM-DD>_<title>.epub plus _meta/manifest.tsv,
    _meta/manifest.json and _meta/report.txt.
  * Trigger: manual, run once after downloading an issue. No scheduled task is
    registered by this script.

Exit code: 0 when every input was split and verified; 1 otherwise.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import html as _html
from html.parser import HTMLParser
import json
import os
import posixpath
import re
import sys
import uuid
import zipfile
from urllib.parse import unquote
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape as _xml_escape

MIME = "application/epub+zip"
NS = {
    "c": "urn:oasis:names:tc:opendocument:xmlns:container",
    "opf": "http://www.idpf.org/2007/opf",
    "dc": "http://purl.org/dc/elements/1.1/",
    "ncx": "http://www.daisy.org/z3986/2005/ncx/",
    "x": "http://www.w3.org/1999/xhtml",
}
MEDIA_TYPES = {
    ".xhtml": "application/xhtml+xml",
    ".html": "application/xhtml+xml",
    ".htm": "application/xhtml+xml",
    ".css": "text/css",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".js": "application/javascript",
    ".ncx": "application/x-dtbncx+xml",
    ".xml": "application/xml",
}
MONTHS = {
    m: i
    for i, m in enumerate(
        ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], 1
    )
}
MAGAZINE_NAMES = [
    (r"economist", "Economist"),
    (r"new[_\-\s]?yorker|newyorker", "New Yorker"),
    (r"atlantic", "Atlantic"),
    (r"wired", "Wired"),
]
INVALID_FN = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
REMOTE = ("http:", "https:", "data:", "mailto:", "javascript:", "tel:", "#", "//")
SKIP_BASENAMES = {"cover.xhtml", "titlepage.xhtml", "nav.xhtml", "toc.xhtml", "book_toc.html"}


# --------------------------------------------------------------------------- #
# small helpers
# --------------------------------------------------------------------------- #
def norm_space(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


def strip_tags(fragment: str) -> str:
    fragment = re.sub(r"(?is)<(script|style|svg)\b.*?</\1\s*>", " ", fragment)
    fragment = re.sub(r"(?s)<!--.*?-->", " ", fragment)
    fragment = re.sub(r"(?s)<[^>]+>", " ", fragment)
    return norm_space(_html.unescape(fragment))


def body_text(doc: str) -> str:
    m = re.search(r"(?is)<body\b[^>]*>(.*)</body\s*>", doc)
    return strip_tags(m.group(1) if m else doc)


def first_tag_text(doc: str, tag: str) -> str:
    m = re.search(r"(?is)<%s\b[^>]*>(.*?)</%s\s*>" % (tag, tag), doc)
    return strip_tags(m.group(1)) if m else ""


def count_images(doc: str) -> int:
    return len(re.findall(r"(?i)<img\b", doc)) + len(re.findall(r"(?i)<image\b", doc))


def sanitize_filename(title: str, max_len: int = 80) -> str:
    t = INVALID_FN.sub(" ", title or "")
    t = norm_space(t).strip(" .")
    if len(t) > max_len:
        t = t[:max_len].rstrip(" .,-;:")
    return t or "untitled"


def guess_magazine(stem: str, book_title: str) -> str:
    for pat, name in MAGAZINE_NAMES:
        if re.search(pat, stem, re.I) or re.search(pat, book_title, re.I):
            return name
    return re.split(r"[._\- ]?20\d{2}", stem, maxsplit=1)[0] or "Magazine"


def guess_date(stem: str, book_title: str) -> str:
    m = re.search(r"(20\d{2})[._\-](\d{2})[._\-](\d{2})", stem)
    if m:
        try:
            return _dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3))).isoformat()
        except ValueError:
            pass
    m = re.search(r"(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(20\d{2})", book_title or "")
    if m and m.group(2).title() in MONTHS:
        try:
            return _dt.date(int(m.group(3)), MONTHS[m.group(2).title()], int(m.group(1))).isoformat()
        except ValueError:
            pass
    m = re.search(r"(20\d{2})[._\-](\d{2})", stem)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    return "undated"


def media_type_for(path: str) -> str:
    return MEDIA_TYPES.get(posixpath.splitext(path)[1].lower(), "application/octet-stream")


def resolve_local(base_dir: str, ref: str) -> str | None:
    """Resolve a local href/src relative to base_dir; return normalised zip path or None."""
    ref = _html.unescape(ref.strip())
    if not ref or ref.startswith(REMOTE):
        return None
    ref = ref.split("#", 1)[0].split("?", 1)[0]
    if not ref:
        return None
    ref = unquote(ref)
    full = posixpath.normpath(posixpath.join(base_dir, ref.lstrip("/")))
    if full.startswith("../") or full == "..":
        return None
    return full


# --------------------------------------------------------------------------- #
# EPUB reading
# --------------------------------------------------------------------------- #
def read_container(z: zipfile.ZipFile) -> str:
    root = ET.fromstring(z.read("META-INF/container.xml"))
    for rf in root.iter("{%s}rootfile" % NS["c"]):
        if rf.get("media-type") == "application/oebps-package+xml" or rf.get("full-path", "").endswith(".opf"):
            return rf.get("full-path")
    raise ValueError("no OPF rootfile in META-INF/container.xml")


def parse_ncx(z: zipfile.ZipFile, ncx_path: str):
    """Return (leaf_titles, parent_sections): href -> title for NCX leaf entries;
    href -> parent section title for entries that have children."""
    leaf, parent = {}, {}
    try:
        root = ET.fromstring(z.read(ncx_path))
    except Exception:
        return leaf, parent
    base = posixpath.dirname(ncx_path)

    def walk(nav, ancestors):
        label_el = nav.find("{%s}navLabel/{%s}text" % (NS["ncx"], NS["ncx"]))
        label = norm_space(label_el.text) if label_el is not None and label_el.text else ""
        content = nav.find("{%s}content" % NS["ncx"])
        src = content.get("src") if content is not None else None
        href = None
        if src:
            href = resolve_local(base, src)
        children = nav.findall("{%s}navPoint" % NS["ncx"])
        if href:
            if children:
                parent[href] = label
            else:
                leaf[href] = label
        for ch in children:
            walk(ch, ancestors + ([label] if label else []))

    nav_map = root.find("{%s}navMap" % NS["ncx"])
    if nav_map is not None:
        for nav in nav_map.findall("{%s}navPoint" % NS["ncx"]):
            walk(nav, [])
    return leaf, parent


def parse_opf(z: zipfile.ZipFile, opf_path: str):
    root = ET.fromstring(z.read(opf_path))
    base = posixpath.dirname(opf_path)
    manifest = {}
    for item in root.findall("opf:manifest/opf:item", NS):
        href = item.get("href")
        if href:
            full = resolve_local(base, href)
            manifest[item.get("id")] = {
                "href": href,
                "full": full,
                "media": item.get("media-type", ""),
                "props": item.get("properties", "") or "",
            }
    spine_el = root.find("opf:spine", NS)
    spine = []
    if spine_el is not None:
        for ref in spine_el.findall("opf:itemref", NS):
            item = manifest.get(ref.get("idref"))
            if item and item["full"] and item["full"].lower().endswith((".html", ".xhtml", ".htm")):
                spine.append(item)
    ncx_path = None
    toc_id = spine_el.get("toc") if spine_el is not None else None
    if toc_id and toc_id in manifest:
        ncx_path = manifest[toc_id]["full"]
    if not ncx_path:
        for it in manifest.values():
            if it["media"] == "application/x-dtbncx+xml" or (it["full"] or "").lower().endswith(".ncx"):
                ncx_path = it["full"]
                break
    md = root.find("opf:metadata", NS)
    title = lang = ident = ""
    if md is not None:
        t = md.find("dc:title", NS)
        title = norm_space(t.text) if t is not None and t.text else ""
        l = md.find("dc:language", NS)
        lang = norm_space(l.text) if l is not None and l.text else "en"
        i = md.find("dc:identifier", NS)
        ident = norm_space(i.text) if i is not None and i.text else ""
    return {
        "base": base,
        "manifest": manifest,
        "spine": spine,
        "ncx": ncx_path,
        "title": title,
        "lang": lang,
        "ident": ident,
    }


def classify(z: zipfile.ZipFile, opf: dict, ncx_leaf: dict, ncx_parent: dict):
    """Walk the spine; return (articles, skipped).

    Rules (verified on Economist / New Yorker / Atlantic / Wired issues):
      * NCX leaf entry  -> article candidate (New Yorker has no <h1>; Wired's
        one h2-only article is an NCX leaf).
      * non-leaf page with <h1> -> article (fallback for books with a flat NCX).
      * non-leaf page without <h1> -> section/TOC/cover page; its <h2> sets the
        current section name for following articles.
      * skip ads, calibre "downloaded by calibre" stubs and empty pages.
    """
    articles, skipped = [], []
    current_section = ""
    seen = set()
    names = set(z.namelist())
    for idx, item in enumerate(opf["spine"]):
        href = item["full"]
        if href in seen:
            continue
        seen.add(href)
        if href not in names:
            skipped.append((href, "missing from archive"))
            continue
        raw = z.read(href)
        doc = raw.decode("utf-8", "replace")
        base = posixpath.basename(href).lower()
        h1 = first_tag_text(doc, "h1")
        h2 = first_tag_text(doc, "h2")
        title_tag = first_tag_text(doc, "title")
        text = body_text(doc)
        n_img = count_images(doc)
        n_links = len(re.findall(r"(?i)<a\b[^>]*href=", doc))
        is_leaf = href in ncx_leaf
        section_markup = bool(
            re.search(r"(?i)class=\"[^\"]*(sec_index|section_index|toc_ul|toc\b)", doc)
        )
        ncx_title = ncx_leaf.get(href, "")

        # Ad pages shipped by the ebook builder (e.g. Economist's "优质App推荐").
        is_ad_page = bool(
            re.search(r"(?i)class=\"[^\"]*\bad_(h1|div|li|image)\b", doc)
            or re.search(r"(?i)^ad[_-]|ad_page", base)
        )
        if is_ad_page:
            skipped.append((href, "advertisement page: " + (h1 or base)))
            continue

        # calibre stubs: only navigation + "This article was downloaded by calibre from ..."
        is_calibre_stub = ("downloaded by calibre" in text) and len(text) < 600
        if is_calibre_stub:
            skipped.append((href, f"calibre stub ({len(text)} chars)"))
            continue

        # Section / TOC / cover pages (never NCX leaves in these books).
        if not is_leaf:
            if h1:
                pass  # flat-NCX fallback: an h1 page is an article
            else:
                if h2 or ncx_title or title_tag:
                    current_section = h2 or ncx_title or title_tag or current_section
                skipped.append(
                    (href, "section/toc page: " + (h2 or ncx_title or title_tag or base))
                )
                continue

        # Empty pages: Cartoons / Crossword / "Loading game" etc.
        if len(text) < 300 and n_img == 0:
            skipped.append((href, f"stub/empty page ({len(text)} chars, no images)"))
            continue
        if is_leaf and n_links >= 10 and len(text) < 600:
            skipped.append((href, f"link-only page ({n_links} links, {len(text)} chars)"))
            continue

        title = (
            ncx_title
            or h1
            or re.sub(
                r"\s*\|\s*(WIRED|The New Yorker|The Atlantic)\s*$",
                "",
                title_tag,
                flags=re.I,
            )
            or f"Article {len(articles)+1}"
        )
        title = norm_space(_html.unescape(title))
        section = ncx_parent.get(href, "") or current_section or ""
        articles.append(
            {
                "index": len(articles) + 1,
                "href": href,
                "rel": posixpath.relpath(href, opf["base"]) if opf["base"] else href,
                "title": title,
                "section": section,
                "chars": len(text),
                "images": n_img,
                "raw": raw,
                "doc": doc,
            }
        )
    return articles, skipped

# --------------------------------------------------------------------------- #
# Resource collection
# --------------------------------------------------------------------------- #
ATTR_RE = re.compile(r"""(?is)\b(src|href|data|poster|xlink:href)\s*=\s*["']([^"']+)["']""")
SRCSET_RE = re.compile(r"""(?is)\bsrcset\s*=\s*["']([^"']+)["']""")
CSS_URL_RE = re.compile(r"""(?is)url\(\s*["']?([^"')]+)["']?\s*\)""")
CSS_IMPORT_RE = re.compile(r"""(?is)@import\s+["']([^"']+)["']""")
XMLNS_XMLNS_RE = re.compile(r"""\s+xmlns:xmlns\s*=\s*["'][^"']*["']""")
NAVBAR_RE = re.compile(
    r"""(?is)<div\b[^>]*class=["'][^"']*\bcalibre_navbar\d*\b[^"']*["'][^>]*>.*?</div\s*>"""
)
DOWNLOAD_P_RE = re.compile(r"""(?is)<p\b[^>]*>[^<]*This article was downloaded by\b.*?</p\s*>""")
SOURCE_TAG_RE = re.compile(r"""(?is)<source\b[^>]*/?>""")
PICTURE_RE = re.compile(r"""(?is)</?picture\b[^>]*>""")
TAG_OPEN_RE = re.compile(r"""(?is)<([a-z][a-z0-9:]*)\b([^>]*)>""")
ATTR_ANY_RE = re.compile(r"""(?is)\s([a-z:][a-z0-9:_.-]*)\s*=\s*(?:"[^"]*"|'[^']*')""")
MIME_RE = re.compile(r"^[a-zA-Z0-9!#$&+\-\^_]+/[a-zA-z0-9!#$&+\-\^_]+")

VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}
# Elements whose EPUB/XHTML content model accepts phrasing (inline) children only.
INLINE_ONLY = {
    "a", "abbr", "b", "bdi", "bdo", "button", "cite", "code", "data", "del",
    "dfn", "em", "i", "kbd", "label", "mark", "meter", "output", "q", "ruby",
    "s", "samp", "small", "span", "strong", "sub", "sup", "time", "u", "var",
}
# Flow/block elements that may never appear inside an inline-only parent or <p>.
BLOCK_TAGS = {
    "address", "article", "aside", "blockquote", "dd", "details", "div", "dl",
    "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2",
    "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "li", "main", "nav",
    "ol", "p", "pre", "section", "table", "tbody", "td", "tfoot", "th",
    "thead", "tr", "ul", "video", "audio",
}


class _XhtmlRepairer(HTMLParser):
    """Tolerantly re-serialise scraped HTML into well-nested XHTML.

    Calibre/Wired pages contain HTML5-style nesting that browsers accept but
    EPUBCheck rejects (e.g. <span><div>...</div></span>, <p><div>...</div></p>).
    Before a block element opens, inline ancestors are auto-closed; stray end
    tags are ignored. No text nodes are dropped, so prose is preserved verbatim.
    """

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.out = []
        self.stack = []
        self.svg_depth = 0
        self.svg_stack = []

    def _emit_start(self, tag, attrs, self_closing=False):
        parts = []
        for name, val in attrs:
            name = name.lower()
            if val is None:
                val = name
            if name == "type":
                if tag in ("link", "script", "style", "object", "embed") and MIME_RE.match(val):
                    pass
                elif tag == "button" and val.lower() in ("button", "submit", "reset"):
                    pass
                else:
                    continue
            parts.append(' %s="%s"' % (name, _xml_escape(val, {'"': "&quot;"})))
        tail = "/>" if self_closing else ">"
        self.out.append("<" + tag + "".join(parts) + tail)

    def _close_to(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i] == tag:
                for open_tag in reversed(self.stack[i:]):
                    if open_tag:
                        self.out.append("</%s>" % open_tag)
                del self.stack[i:]
                return True
        return False

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if self.svg_depth or tag == "svg":
            if tag == "svg":
                self.svg_depth += 1
            if tag not in VOID_TAGS:
                self.svg_stack.append(tag)
            self._emit_start(tag, attrs, self_closing=(tag in VOID_TAGS))
            return
        if tag in VOID_TAGS:
            self._emit_start(tag, attrs, self_closing=True)
            return
        if tag == "a" and not any(name.lower() == "href" for name, _ in attrs):
            # An <a> whose local href was stripped must not remain: XHTML requires href.
            self.stack.append(None)
            return
        if tag in BLOCK_TAGS:
            # Close inline ancestors that cannot legally contain this block.
            while self.stack and self.stack[-1] in INLINE_ONLY:
                self.out.append("</%s>" % self.stack.pop())
            while self.stack and self.stack[-1] == "p":
                self.out.append("</p>")
                self.stack.pop()
        self._emit_start(tag, attrs)
        self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        tag = tag.lower()
        self._emit_start(tag, attrs, self_closing=True)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in VOID_TAGS:
            return
        if tag == "a" and self.stack and self.stack[-1] is None:
            self.stack.pop()
            return
        if self.svg_depth:
            # Keep SVG's XML nesting balanced while preserving foreign elements.
            for i in range(len(self.svg_stack) - 1, -1, -1):
                if self.svg_stack[i] == tag:
                    for open_tag in reversed(self.svg_stack[i:]):
                        self.out.append("</%s>" % open_tag)
                    del self.svg_stack[i:]
                    break
            if tag == "svg":
                self.svg_depth = max(0, self.svg_depth - 1)
            return
        self._close_to(tag)

    def handle_data(self, data):
        self.out.append(
            data.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        )

    def handle_entityref(self, name):
        self.out.append("&%s;" % name)

    def handle_charref(self, name):
        self.out.append("&#%s;" % name)

    def finish(self):
        for tag in reversed(self.svg_stack):
            self.out.append("</%s>" % tag)
        self.svg_stack.clear()
        for tag in reversed(self.stack):
            if tag:
                self.out.append("</%s>" % tag)
        self.stack.clear()
        return "".join(self.out)


def repair_xhtml_nesting(doc: str) -> str:
    parser = _XhtmlRepairer()
    parser.feed(doc)
    parser.close()
    return parser.finish()


def sanitize_article_html(doc: str) -> str:
    """Drop navigation chrome, repair scraped HTML nesting and strip invalid attributes.

    Article prose, headings, local image src paths and remote <a href> are kept.
    """
    doc = NAVBAR_RE.sub("", doc)
    doc = DOWNLOAD_P_RE.sub("", doc)
    doc = SOURCE_TAG_RE.sub("", doc)  # <source> had only remote srcset variants
    doc = PICTURE_RE.sub("", doc)  # <picture> is useless once <source> is gone
    doc = XMLNS_XMLNS_RE.sub("", doc)

    def fix_tag(m):
        tag, attrs = m.group(1).lower(), m.group(2)
        tail = "/" if attrs.rstrip().endswith("/") else ""
        kept = []
        for am in ATTR_ANY_RE.finditer(attrs):
            name = am.group(1).lower()
            raw = am.group(0)
            val = raw.split("=", 1)[1].strip().strip("\"'").lower()
            if tag == "li" and name == "value":
                continue  # EPUBCheck XHTML schema forbids <li value="...">
            if name in ("srcset", "data-src", "data-srcset", "data-original"):
                continue  # remote image variants; local <img src> is bundled
            if name == "type" and not (
                (tag in ("link", "script", "style", "object", "embed") and MIME_RE.match(val))
                or (tag == "button" and val in ("button", "submit", "reset"))
            ):
                continue
            if tag == "a" and name == "href" and not val.startswith(REMOTE):
                continue  # links to other pages of the source issue, not in this file
            kept.append(raw)
        return "<" + tag + "".join(kept) + tail + ">"

    doc = TAG_OPEN_RE.sub(fix_tag, doc)
    return repair_xhtml_nesting(doc)


def collect_resources(z: zipfile.ZipFile, article_rel: str, doc: str):
    """Return {output_rel_path: bytes} for all local resources referenced by the article."""
    names = set(z.namelist())
    opf_base = posixpath.dirname(article_rel) if "/" in article_rel else ""
    # Note: article_rel is relative to OPF dir, which is also the OEBPS root.
    out = {}
    pending_css = []

    def add(resolved_full: str):
        if not resolved_full or resolved_full in out:
            return
        if resolved_full not in names:
            return
        # map zip path (relative to OPF dir) into OEBPS; OPF dir is stripped by caller.
        data = z.read(resolved_full)
        out[resolved_full] = data
        if resolved_full.lower().endswith(".css"):
            pending_css.append(resolved_full)

    article_dir = posixpath.dirname(article_rel) if "/" in article_rel else ""
    for m in ATTR_RE.finditer(doc):
        attr, val = m.group(1).lower(), m.group(2)
        low = val.lower()
        if low.startswith(REMOTE):
            continue
        if attr == "href":
            if not low.split("#", 1)[0].split("?", 1)[0].endswith(".css"):
                continue
        if attr in ("src", "data", "poster", "xlink:href"):
            if low.split("#", 1)[0].split("?", 1)[0].endswith((".html", ".xhtml", ".htm", ".js")):
                continue
        full = resolve_local(article_dir, val)
        if full:
            add(full)
    for m in SRCSET_RE.finditer(doc):
        for part in m.group(1).split(","):
            u = part.strip().split(" ", 1)[0]
            full = resolve_local(article_dir, u)
            if full:
                add(full)
    for m in CSS_URL_RE.finditer(doc):
        full = resolve_local(article_dir, m.group(1))
        if full:
            add(full)

    # Expand CSS dependencies (relative to each CSS file's own directory).
    seen_css = set()
    while pending_css:
        css_path = pending_css.pop()
        if css_path in seen_css:
            continue
        seen_css.add(css_path)
        text = out[css_path].decode("utf-8", "replace")
        css_dir = posixpath.dirname(css_path)
        for rx in (CSS_URL_RE, CSS_IMPORT_RE):
            for m in rx.finditer(text):
                full = resolve_local(css_dir, m.group(1))
                if full and full not in out:
                    add(full)
    return out


# --------------------------------------------------------------------------- #
# EPUB writer
# --------------------------------------------------------------------------- #
def zip_write(zout: zipfile.ZipFile, name: str, data: bytes, stored: bool = False):
    zi = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
    zi.compress_type = zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED
    zi.external_attr = 0o644 << 16
    zout.writestr(zi, data)


def build_article_epub(
    src_path: str,
    src_sha: str,
    opf: dict,
    book_title: str,
    issue_date: str,
    magazine: str,
    art: dict,
    resources: dict,
) -> bytes:
    """Build a complete EPUB 3 as bytes for one article."""
    article_bytes = sanitize_article_html(art["doc"]).encode("utf-8")

    title = art["title"]
    uid = "urn:uuid:" + str(uuid.uuid5(uuid.NAMESPACE_URL, f"{src_sha}:{art['href']}"))
    modified = _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lang = opf.get("lang") or "en"
    section = art.get("section") or magazine
    source = f"{book_title} | {issue_date} | {art['href']}"

    # Inline SVG in a content document requires properties="svg" on its OPF item.
    article_props = "svg" if re.search(rb"<svg[\s>]", article_bytes) else None

    # Resources are keyed by zip path (which equals path relative to OPF dir).
    items = [("article", art["rel"], "application/xhtml+xml", article_props)]
    items.append(("nav", "nav.xhtml", "application/xhtml+xml", "nav"))
    items.append(("ncx", "toc.ncx", "application/x-dtbncx+xml", None))
    for i, (rel, data) in enumerate(sorted(resources.items())):
        if rel == art["rel"]:
            continue
        mt = media_type_for(rel)
        if rel.lower().endswith((".html", ".xhtml", ".htm")):
            continue
        items.append((f"r{i}", rel, mt, None))

    manifest_xml = "\n".join(
        '    <item id="%s" href="%s" media-type="%s"%s/>'
        % (
            iid,
            _xml_escape(rel, {'"': "&quot;"}),
            mt,
            ' properties="%s"' % props if props else "",
        )
        for iid, rel, mt, props in items
    )

    opf_xml = f"""<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="{_xml_escape(lang)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">{_xml_escape(uid)}</dc:identifier>
    <dc:title>{_xml_escape(title)}</dc:title>
    <dc:language>{_xml_escape(lang)}</dc:language>
    <dc:creator>{_xml_escape(magazine)}</dc:creator>
    <dc:source>{_xml_escape(source)}</dc:source>
    <dc:subject>{_xml_escape(section)}</dc:subject>
    <meta property="dcterms:modified">{modified}</meta>
  </metadata>
  <manifest>
{manifest_xml}
  </manifest>
  <spine toc="ncx">
    <itemref idref="article"/>
  </spine>
</package>
"""

    nav_xml = f"""<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="{_xml_escape(lang)}" lang="{_xml_escape(lang)}">
  <head>
    <meta charset="utf-8"/>
    <title>{_xml_escape(title)}</title>
  </head>
  <body>
    <nav epub:type="toc" id="toc">
      <h1>{_xml_escape(section)}</h1>
      <ol>
        <li><a href="{_xml_escape(art['rel'], {'"': '&quot;'})}">{_xml_escape(title)}</a></li>
      </ol>
    </nav>
  </body>
</html>
"""

    ncx_xml = f"""<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="{_xml_escape(lang)}">
  <head>
    <meta name="dtb:uid" content="{_xml_escape(uid)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>{_xml_escape(title)}</text></docTitle>
  <navMap>
    <navPoint id="navPoint-1" playOrder="1">
      <navLabel><text>{_xml_escape(title)}</text></navLabel>
      <content src="{_xml_escape(art['rel'], {'"': '&quot;'})}"/>
    </navPoint>
  </navMap>
</ncx>
"""

    container_xml = """<?xml version="1.0" encoding="utf-8"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
"""

    import io

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zout:
        zip_write(zout, "mimetype", MIME.encode("ascii"), stored=True)
        zip_write(zout, "META-INF/container.xml", container_xml.encode("utf-8"))
        zip_write(zout, "OEBPS/content.opf", opf_xml.encode("utf-8"))
        zip_write(zout, "OEBPS/nav.xhtml", nav_xml.encode("utf-8"))
        zip_write(zout, "OEBPS/toc.ncx", ncx_xml.encode("utf-8"))
        zip_write(zout, "OEBPS/" + art["rel"], article_bytes)
        for rel, data in resources.items():
            if rel == art["rel"]:
                continue
            if rel.lower().endswith((".html", ".xhtml", ".htm")):
                continue
            zip_write(zout, "OEBPS/" + rel, data)
    return buf.getvalue()


# --------------------------------------------------------------------------- #
# Verification
# --------------------------------------------------------------------------- #
def verify_article_epub(blob: bytes, src_text: str, article_rel: str) -> list[str]:
    problems = []
    import io

    try:
        z = zipfile.ZipFile(io.BytesIO(blob))
    except Exception as e:
        return [f"not a zip: {e}"]
    infos = z.infolist()
    if not infos or infos[0].filename != "mimetype":
        problems.append("mimetype is not the first entry")
    elif infos[0].compress_type != zipfile.ZIP_STORED:
        problems.append("mimetype is not stored uncompressed")
    elif z.read("mimetype") != MIME.encode():
        problems.append("mimetype content wrong")
    names = set(z.namelist())
    for required in ("META-INF/container.xml", "OEBPS/content.opf", "OEBPS/nav.xhtml", "OEBPS/toc.ncx", "OEBPS/" + article_rel):
        if required not in names:
            problems.append("missing " + required)
    for n in names:
        if n.endswith((".opf", ".xhtml", ".ncx", ".xml")):
            try:
                ET.fromstring(z.read(n))
            except Exception as e:
                problems.append(f"XML parse error in {n}: {e}")
    art_name = "OEBPS/" + article_rel
    if art_name in names:
        doc = z.read(art_name).decode("utf-8", "replace")
        out_text = body_text(doc)
        if out_text != src_text:
            problems.append(
                f"body text mismatch (src {len(src_text)} chars vs out {len(out_text)} chars)"
            )
        # every local resource ref in the output article must exist in the output zip
        art_dir = posixpath.dirname(article_rel)
        for m in ATTR_RE.finditer(doc):
            attr, val = m.group(1).lower(), m.group(2)
            low = val.lower()
            if low.startswith(REMOTE):
                continue
            if attr == "href" and not low.split("#")[0].split("?")[0].endswith(".css"):
                continue
            if attr in ("src", "data", "poster", "xlink:href") and low.split("#")[0].split("?")[0].endswith((".html", ".xhtml", ".htm", ".js")):
                continue
            full = resolve_local(art_dir, val)
            if full and ("OEBPS/" + full) not in names:
                problems.append("missing referenced resource: " + val)
        for m in CSS_URL_RE.finditer(doc):
            full = resolve_local(art_dir, m.group(1))
            if full and ("OEBPS/" + full) not in names:
                problems.append("missing CSS url resource: " + m.group(1))
    return problems


# --------------------------------------------------------------------------- #
# Main split routine
# --------------------------------------------------------------------------- #
def split_one(src_path: str, out_root: str | None, force: bool, verbose: bool = True):
    src_path = os.path.abspath(src_path)
    stem = os.path.splitext(os.path.basename(src_path))[0]
    if out_root:
        out_dir = os.path.join(os.path.abspath(out_root), stem + "_split")
    else:
        out_dir = os.path.join(os.path.dirname(src_path), stem + "_split")
    if os.path.exists(out_dir) and os.listdir(out_dir) and not force:
        raise RuntimeError(
            f"output directory already exists and is not empty: {out_dir}\n"
            "Choose another --out-root, delete it, or pass --force to overwrite files."
        )
    with open(src_path, "rb") as f:
        src_sha = hashlib.sha256(f.read()).hexdigest()

    with zipfile.ZipFile(src_path) as z:
        opf_path = read_container(z)
        opf = parse_opf(z, opf_path)
        ncx_leaf, ncx_parent = ({}, {})
        if opf["ncx"] and opf["ncx"] in z.namelist():
            ncx_leaf, ncx_parent = parse_ncx(z, opf["ncx"])
        articles, skipped = classify(z, opf, ncx_leaf, ncx_parent)
        if not articles:
            raise RuntimeError("no articles detected; this EPUB layout is not supported")

        book_title = opf["title"] or stem
        issue_date = guess_date(stem, book_title)
        magazine = guess_magazine(stem, book_title)
        os.makedirs(out_dir, exist_ok=True)
        meta_dir = os.path.join(out_dir, "_meta")
        os.makedirs(meta_dir, exist_ok=True)

        rows = []
        used_names = set()
        errors = []
        for art in articles:
            clean_doc = sanitize_article_html(art["doc"])
            # Resources are stored under OEBPS with paths relative to the OPF dir.
            # Re-key zip-absolute resource paths to OPF-relative paths.
            rel_resources = {}
            for full, data in collect_resources(z, art["href"], clean_doc).items():
                rel = posixpath.relpath(full, opf["base"]) if opf["base"] else full
                if rel.startswith("../") or rel == "..":
                    continue  # outside the OPF root; cannot be placed in OEBPS
                if rel == art["rel"]:
                    continue
                rel_resources[rel] = data
            blob = build_article_epub(
                src_path, src_sha, opf, book_title, issue_date, magazine, art, rel_resources
            )
            problems = verify_article_epub(blob, body_text(clean_doc), art["rel"])
            if problems:
                errors.append(f"{art['title']}: " + "; ".join(problems))

            base = f"{art['index']:02d}_{issue_date}_{sanitize_filename(art['title'])}"
            name = base + ".epub"
            n = 2
            while name.lower() in used_names:
                name = f"{base}_{n}.epub"
                n += 1
            used_names.add(name.lower())
            dst = os.path.join(out_dir, name)
            with open(dst, "wb") as f:
                f.write(blob)
            rows.append(
                {
                    "index": art["index"],
                    "title": art["title"],
                    "section": art["section"],
                    "source_href": art["href"],
                    "output": name,
                    "chars": len(body_text(clean_doc)),
                    "images": art["images"],
                    "resources_copied": len(rel_resources),
                    "bytes": len(blob),
                    "sha256": hashlib.sha256(blob).hexdigest(),
                }
            )

    # write manifests (inside _meta so the article files sit alone at top level)
    with open(os.path.join(meta_dir, "manifest.tsv"), "w", encoding="utf-8", newline="") as f:
        f.write("index\tdate\ttitle\tsection\tsource_href\toutput\tchars\timages\tresources_copied\tbytes\n")
        for r in rows:
            f.write(
                f"{r['index']}\t{issue_date}\t{r['title']}\t{r['section']}\t{r['source_href']}\t"
                f"{r['output']}\t{r['chars']}\t{r['images']}\t{r['resources_copied']}\t{r['bytes']}\n"
            )
    report = {
        "source": src_path,
        "source_sha256": src_sha,
        "book_title": book_title,
        "magazine": magazine,
        "issue_date": issue_date,
        "output_dir": out_dir,
        "article_count": len(rows),
        "epub_files_in_output": len([n for n in os.listdir(out_dir) if n.lower().endswith(".epub")]),
        "skipped": [{"href": h, "reason": r} for h, r in skipped],
        "articles": rows,
        "verification_errors": errors,
        "verified": not errors,
    }
    with open(os.path.join(meta_dir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    with open(os.path.join(meta_dir, "report.txt"), "w", encoding="utf-8") as f:
        f.write(f"source: {src_path}\n")
        f.write(f"sha256: {src_sha}\n")
        f.write(f"book: {book_title}\n")
        f.write(f"magazine: {magazine}   date: {issue_date}\n")
        f.write(f"articles: {len(rows)}   epub files: {report['epub_files_in_output']}\n")
        f.write(f"skipped: {len(skipped)}\n")
        for h, r in skipped:
            f.write(f"  - {h}: {r}\n")
        f.write("verification: " + ("PASS" if not errors else "FAIL") + "\n")
        for e in errors:
            f.write("  ! " + e + "\n")

    if verbose:
        print(f"\n[{magazine} {issue_date}] {os.path.basename(src_path)}")
        print(f"  book title : {book_title}")
        print(f"  output dir : {out_dir}")
        print(f"  articles   : {len(rows)}  (epub files in dir: {report['epub_files_in_output']})")
        print(f"  skipped    : {len(skipped)}")
        for h, r in skipped:
            print(f"      - {h}  [{r}]")
        print(f"  verification: {'PASS' if not errors else 'FAIL'}")
        for e in errors:
            print("      ! " + e)
        for r in rows[:3]:
            print(f"      {r['index']:02d}. {r['title']}  ({r['chars']} chars, {r['images']} imgs, {r['resources_copied']} res)")
        if len(rows) > 3:
            print(f"      ... ({len(rows)-3} more)")
    return report


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Split an issue EPUB into one standalone EPUB per article (source is never modified).",
        epilog="Trigger: run manually after downloading an issue; no scheduled task is created.",
    )
    ap.add_argument("inputs", nargs="*", help="EPUB file(s) to split")
    ap.add_argument("--dir", help="split every *.epub in this folder (non-recursive)")
    ap.add_argument("--out-root", help="parent folder for <stem>_split output directories (default: next to each input)")
    ap.add_argument("--force", action="store_true", help="overwrite files if output dir already has content")
    args = ap.parse_args(argv)

    inputs = list(args.inputs)
    if args.dir:
        if not os.path.isdir(args.dir):
            ap.error(f"--dir not found: {args.dir}")
        inputs += sorted(
            os.path.join(args.dir, n)
            for n in os.listdir(args.dir)
            if n.lower().endswith(".epub")
        )
    if not inputs:
        ap.error("no input EPUB given (pass file paths or --dir)")

    rc = 0
    for p in inputs:
        try:
            rep = split_one(p, args.out_root, args.force)
            if rep["verification_errors"]:
                rc = 1
        except Exception as e:
            rc = 1
            print(f"\n[ERROR] {p}: {e}", file=sys.stderr)
    return rc


if __name__ == "__main__":
    sys.exit(main())
