"""Read article counts from the English Google Scholar author profile HTML."""
import re
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlsplit


_UNKNOWN = (None, None)


def _parameter(href, path, name):
    """Accept one unambiguous query value in a relative or Scholar URL."""
    try:
        url = urlsplit(href)
        if url.scheme not in ("", "http", "https") or url.netloc not in ("", "scholar.google.com"):
            return None
        if url.path.lstrip("/") != path:
            return None
        values = parse_qs(url.query, keep_blank_values=True).get(name, [])
        return values[0] if len(values) == 1 else None
    except ValueError:
        return None


def _count(text, links):
    # Scholar uses an empty anchor with href="" for an uncited paper.
    if len(links) > 1:
        return _UNKNOWN
    href = links[0] if links else ""
    if not href and text in ("", "0"):
        return 0, None
    cluster = _parameter(href, "scholar", "cites")
    if not cluster or not re.fullmatch(r"[0-9]+", cluster):
        return _UNKNOWN
    # An asterisk is Scholar's estimated-count marker.
    match = re.fullmatch(r"([0-9]{1,3}(?:,[0-9]{3})*|[0-9]{1,12})\s*\*?", text)
    if not match or len(match[1]) > 15:
        return _UNKNOWN
    return int(match[1].replace(",", "")), cluster


class _ProfileParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.articles = {}
        self.row = False
        self.cell = False

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        classes = (attr.get("class") or "").split()
        if tag == "tr":
            self.row = "gsc_a_tr" in classes
            self.cell = False
            self.keys, self.results = [], []
        elif not self.row:
            return
        elif tag == "td":
            if self.cell:  # A missing closing cell must not imply zero.
                self.results.append(_UNKNOWN)
            self.cell = "gsc_a_c" in classes
            self.text, self.links = [], []
            self.open_link = False
        elif self.cell:
            if tag == "a" and "gsc_a_ac" in classes:
                if attr.get("href") is None:
                    self.results.append(_UNKNOWN)
                self.links.append(attr.get("href") or "")
                self.open_link = True
            elif tag not in ("span", "sup", "b", "strong"):
                self.results.append(_UNKNOWN)
        elif tag == "a" and "gsc_a_at" in classes:
            key = _parameter(attr.get("href", ""), "citations", "citation_for_view")
            if key and re.fullmatch(r"[A-Za-z0-9_-]+:[A-Za-z0-9_-]+", key):
                self.keys.append(key)

    def handle_data(self, data):
        if self.cell:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.cell:
            self.open_link = False
        elif tag == "td" and self.cell:
            if self.open_link:
                self.results.append(_UNKNOWN)
            self.results.append(_count("".join(self.text).strip(), self.links))
            self.cell = False
        elif tag == "tr" and self.row:
            self.row = False
            result = _UNKNOWN
            if len(self.keys) == len(self.results) == 1 and not self.cell:
                result = self.results[0]
            for key in self.keys:
                previous = self.articles.get(key, result)
                self.articles[key] = result if previous == result else _UNKNOWN
            self.cell = False


def parse_profile(html: str) -> dict[str, tuple[int | None, str | None]]:
    """Map citation_for_view to (count, cluster ID). No article rows gives {}.

    The caller must keep prior values for absent keys and unknown counts.
    """
    parser = _ProfileParser()
    parser.feed(html)
    parser.close()
    return parser.articles
