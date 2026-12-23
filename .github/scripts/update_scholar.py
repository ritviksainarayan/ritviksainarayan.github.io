"""Refresh the seven paper counts from one public Google Scholar profile."""
import json
import os
from urllib.error import HTTPError
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, build_opener

from scholar_profile import parse_profile
from scholar_pending import NoRedirect, read_queue, reconcile, save_snapshot

AUTHOR = "sLscPDIAAAAJ"
PROFILE = f"https://scholar.google.com/citations?user={AUTHOR}&hl=en"
# Versionless arXiv identifier -> last part of the profile's citation_for_view.
# These stable keys identify uncited papers too. Titles can change between revisions.
PAPERS = {
    "2605.04141": "Tyk-4Ss8FVUC",  # TOI-5882
    "2610.27484": "Y0pCki6q_DkC",  # Exomoonlight Sonata
    "2510.23708": "u5HHmVD_uO8C",  # Rosette Nebula
    "2603.24682": "zYLM7Y9cAGgC",  # GJ 523 b
    "2509.12315": "u-x6o8ySG0sC",  # NGC 188
    "2603.01313": "2osOgNQ5qMEC",  # KELT-20
    "2601.08985": "9yKSN-GCB0IC",  # Ursa Major
}


def fetch_profile(api_key=None):
    url = PROFILE
    if api_key:
        # Raw HTML lets both routes use the same article IDs and zero-count checks.
        url = "https://serpapi.com/search?" + urlencode({
            "engine": "google_scholar_author", "author_id": AUTHOR, "hl": "en",
            "output": "html", "api_key": api_key,
        })
    request = Request(url, headers={
        "User-Agent": "RitvikSaiNarayanWebsite/1.0 (+https://ritviksainarayan.com/)",
        "Accept": "text/html",
    })
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        if response.status != 200 or response.headers.get_content_type() != "text/html":
            raise ValueError("Unexpected response from Scholar")
        return response.read().decode(response.headers.get_content_charset() or "utf-8", errors="replace")


def profile_rows(fetch, source):
    try:
        rows = parse_profile(fetch())
    except HTTPError as error:
        print(f"::warning::{source} returned HTTP {error.code}.")
        return {}
    except Exception as error:
        # A request exception can include the full URL, including the secret.
        print(f"::warning::{source} unavailable ({type(error).__name__}).")
        return {}
    valid = {}
    for paper, article in PAPERS.items():
        count, cluster = rows.get(f"{AUTHOR}:{article}", (None, None))
        if count is not None:
            valid[paper] = (count, cluster)
    # A blank or all-zero response is not reliable for this profile.
    if not any(count for count, _ in valid.values()):
        print(f"::warning::{source} returned no reliable profile rows.")
        return {}
    print(f"{source} verified {len(valid)} of {len(PAPERS)} profile rows.")
    return valid


def refresh(previous, today, fetch=fetch_profile, *, api_key=None):
    """Dates belong to successful observations, never to failed attempts."""
    result = {k: previous[k] for k in PAPERS if k in previous}
    observations = {}
    if api_key:
        observations = profile_rows(lambda: fetch(api_key), "SerpApi")
    if len(observations) < len(PAPERS):
        for paper, value in profile_rows(fetch, "Google Scholar").items():
            observations.setdefault(paper, value)
    for paper, (count, cluster) in observations.items():
        entry = {"count": count, "updated": today}
        if cluster:
            entry["cluster"] = cluster
        result[paper] = entry
    missing = sorted(set(PAPERS) - set(observations))
    result["_check"] = {"date": today, "missing": missing}
    return result


def main():
    path = Path("citations.json")
    previous = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    queue = read_queue(path.parent, PAPERS)
    api_key = os.getenv("SERPAPI_KEY", "").strip()
    today = datetime.now(timezone.utc).date().isoformat()
    # Skip a second scheduled request if a manual or local check already succeeded.
    if os.getenv("GITHUB_EVENT_NAME") == "schedule" and all(
        previous.get(k, {}).get("updated") == today for k in PAPERS
    ) and previous.get("_check", {}).get("missing") == []:
        print("Today's snapshot is already complete.")
        data = previous
    else:
        data = refresh(previous, today, api_key=api_key)
    reconcile(data, queue, api_key)
    save_snapshot(path.parent, data, queue)
    missing = data["_check"]["missing"]
    print(f"Verified {len(PAPERS)-len(missing)} of {len(PAPERS)} papers on {today}.")
    if missing:
        print("::warning::No new counts for " + ", ".join(missing))


if __name__ == "__main__":
    main()
