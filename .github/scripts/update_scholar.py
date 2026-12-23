"""Refresh the seven paper counts from one public Google Scholar profile."""
import json
import os
from urllib.error import HTTPError
from datetime import datetime, timezone
from pathlib import Path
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


def fetch_profile():
    request = Request(PROFILE, headers={
        "User-Agent": "RitvikSaiNarayanWebsite/1.0 (+https://ritviksainarayan.com/)",
        "Accept": "text/html",
    })
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        if response.status != 200 or response.headers.get_content_type() != "text/html":
            raise ValueError("Unexpected response from Scholar")
        return response.read().decode(response.headers.get_content_charset() or "utf-8", errors="replace")


def refresh(previous, today, fetch=fetch_profile):
    """Dates belong to successful observations, never to failed attempts."""
    result = {k: previous[k] for k in PAPERS if k in previous}
    try:
        rows = parse_profile(fetch())
    except HTTPError as error:
        print(f"::warning::Google Scholar returned HTTP {error.code}. No redirects or retries attempted.")
        rows = {}
    except Exception as error:
        print(f"::warning::Profile unavailable ({type(error).__name__})")
        rows = {}
    observations = {k: rows.get(f"{AUTHOR}:{key}", (None, None)) for k, key in PAPERS.items()}
    # An interstitial or a blank table must not erase the last observation.
    if not any(count for count, _ in observations.values()):
        observations = {}
    verified = []
    for paper, (count, cluster) in observations.items():
        if count is None:
            continue
        entry = {"count": count, "updated": today}
        if cluster:
            entry["cluster"] = cluster
        result[paper] = entry
        verified.append(paper)
    missing = sorted(set(PAPERS) - set(verified))
    result["_check"] = {"date": today, "missing": missing}
    return result


def main():
    path = Path("citations.json")
    previous = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    queue = read_queue(path.parent, PAPERS)
    today = datetime.now(timezone.utc).date().isoformat()
    # Skip a second scheduled request if a manual or local check already succeeded.
    if os.getenv("GITHUB_EVENT_NAME") == "schedule" and all(
        previous.get(k, {}).get("updated") == today for k in PAPERS
    ) and previous.get("_check", {}).get("missing") == []:
        print("Today's snapshot is already complete.")
        data = previous
    else:
        data = refresh(previous, today)
    reconcile(data, queue, os.getenv("SERPAPI_KEY"))
    save_snapshot(path.parent, data, queue)
    missing = data["_check"]["missing"]
    print(f"Verified {len(PAPERS)-len(missing)} of {len(PAPERS)} papers on {today}.")
    if missing:
        print("::warning::No new counts for " + ", ".join(missing))


if __name__ == "__main__":
    main()
