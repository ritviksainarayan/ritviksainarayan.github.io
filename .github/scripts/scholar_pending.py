"""Reconcile independently verified citations with the citing list, off the website."""
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import unquote, urlencode
from urllib.request import HTTPRedirectHandler, build_opener

QUEUE = ".pending.json"


def fingerprint(kind, text):
    text = unicodedata.normalize("NFKC", text).strip().casefold()
    if kind == "title":
        text = "".join(c for c in text if c.isalnum())
    elif kind == "arxiv":
        text = re.sub(r"v\d+$", "", text.removeprefix("arxiv:"))
    return hashlib.sha256(f"{kind}:{text}".encode()).hexdigest()


def identifiers(row):
    # A title, abstract page and PDF can all identify the same citing work.
    keys = {fingerprint("title", row["title"])}
    for source in [row, *row.get("resources", [])]:
        url = unquote(source.get("link", "")).casefold().split("?")[0].split("#")[0]
        if match := re.search(r"\b10\.\d{4,9}/[^\s]+", url):
            doi = re.sub(r"/(?:meta|pdf|full|abstract|html)$", "", match[0].rstrip("/"))
            keys.add(fingerprint("doi", doi))
        if match := re.search(r"\barxiv\.org/(?:abs|pdf|html)/(\d{4}\.\d{4,5})(?:v\d+)?\b", url):
            keys.add(fingerprint("arxiv", match[1]))
    return keys


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch_page(cluster, start, key):
    # Never print URLs or response bodies. Only the target Scholar ID leaves the job.
    params = urlencode(dict(engine="google_scholar", cites=cluster, hl="en",
                            num=20, start=start, api_key=key))
    with build_opener(NoRedirect).open("https://serpapi.com/search.json?" + params,
                                       timeout=15) as response:
        return json.load(response)


def citing_list(cluster, count, key, fetch=fetch_page):
    """Only treat absence as evidence when the full list agrees with the profile."""
    seen = set()
    keys = set()
    for _ in range(5):
        page = fetch(cluster, len(seen), key)
        if (page.get("error") or page.get("search_metadata", {}).get("status") != "Success"
                or str(page["search_parameters"]["cites"]) != cluster
                or page["search_information"]["total_results"] != count):
            raise ValueError("Unconfirmed list")
        rows = page["organic_results"]
        if not rows:
            break
        for row in rows:
            uid = row["result_id"]
            if not uid or uid in seen or not row["title"].strip():
                raise ValueError("Incomplete or repeated result")
            seen.add(uid)
            keys.update(identifiers(row))
        if len(seen) == count:
            return keys
        if len(seen) > count:
            break
    raise ValueError("Incomplete list")


def read_queue(directory, papers):
    path = Path(directory) / QUEUE
    queue = json.loads(path.read_text()) if path.exists() else {}
    if not isinstance(queue, dict) or not queue.keys() <= papers.keys() or "_check" in queue:
        raise ValueError("Unrecognized target in pending citations")
    for group in queue.values():
        if type(group["baseline"]) is not int or group["baseline"] < 0 or not group["papers"]:
            raise ValueError("Invalid pending citation baseline or empty group")
        seen = set()
        for ids in group["papers"]:
            if (not isinstance(ids, list) or not ids or seen.intersection(ids)
                    or not all(re.fullmatch("[0-9a-f]{64}", x) for x in ids)):
                raise ValueError("Invalid or duplicate pending citation")
            seen.update(ids)
    return queue


def reconcile(feed, queue, key=None, lookup=citing_list):
    """Keep Scholar's count intact. Apply each verified work once, never a daily +1."""
    for paper in feed.keys() - queue.keys():
        if paper != "_check":
            feed[paper].pop("verifiedCount", None)
    for paper in list(queue):
        group = queue[paper]
        entry = feed[paper]
        count = entry["count"]
        available = entry.get("updated") == feed["_check"]["date"] and paper not in feed["_check"]["missing"]
        if available and count <= group["baseline"]:
            # A drop resets the threshold so a rebound is checked, even from zero.
            group["baseline"] = count
            print(f"Scholar count for {paper} did not increase. Skipping citing-list lookup.")
        elif available and key:
            # Keep an increase outstanding until the full list has been verified.
            try:
                matches = lookup(entry["cluster"], count, key)
            except Exception as error:
                # Never log an exception string or a request URL containing the key.
                reason = f"HTTP {error.code}" if isinstance(error, HTTPError) else type(error).__name__
                print(f"::warning::Citing list unavailable or incomplete ({reason}). Pending citations retained.")
            else:
                group["papers"] = [ids for ids in group["papers"] if matches.isdisjoint(ids)]
                group["baseline"] = count
                print(f"SerpApi verified {count} citing works for {paper}. "
                      f"Pending after comparison: {len(group['papers'])}.")
        elif available:
            print("::notice::Set SERPAPI_KEY for automatic citing-list reconciliation.")
        if not group["papers"]:
            del queue[paper]

        # A new raw count might already include any pending work. Until we can
        # compare identities, show the larger known count, never a blind sum.
        entry.pop("verifiedCount", None)
        verified = min(group["baseline"], count) + len(group["papers"])
        if verified > count:
            entry["verifiedCount"] = verified


def save_snapshot(directory, feed, queue):
    directory = Path(directory)
    for name, value in (("citations.json", feed), (QUEUE, queue)):
        (directory / name).write_text(json.dumps(value, sort_keys=True, indent=2) + "\n")


def add_verified(directory, record):
    """Run in a data-branch checkout after verifying the reference and Scholar list."""
    directory = Path(directory)
    feed = json.loads((directory / "citations.json").read_text())
    queue = read_queue(directory, feed)
    paper = record["paper"]
    if not re.fullmatch(r"\d{4}\.\d{4,5}", paper) or paper not in feed:
        raise ValueError("Unknown target")
    count = feed[paper]["count"]
    if type(record["checkedCount"]) is not int or record["checkedCount"] != count or paper in feed["_check"]["missing"]:
        raise ValueError("Recheck the current Scholar list before adding a citation")
    doi, arxiv = record.get("doi", ""), record.get("arxiv", "")
    if doi and not re.fullmatch(r"10\.\d{4,9}/\S+", doi):
        raise ValueError("Expected a DOI, without a URL")
    if arxiv and not re.fullmatch(r"\d{4}\.\d{4,5}(v\d+)?", arxiv):
        raise ValueError("Expected an arXiv identifier")
    if not (doi or arxiv) or len(record.get("title", "").strip()) < 10:
        raise ValueError("Provide the full title and DOI or arXiv ID")
    keys = [fingerprint(k, record[k]) for k in ("doi", "arxiv", "title") if record.get(k)]
    group = queue.setdefault(paper, {"baseline": count, "papers": []})
    if any(set(keys).intersection(other) for other in group["papers"]):
        raise ValueError("Already queued")
    group["papers"].append(keys)
    reconcile(feed, queue)
    save_snapshot(directory, feed, queue)


if __name__ == "__main__":
    import sys
    add_verified(Path.cwd(), json.load(sys.stdin))
