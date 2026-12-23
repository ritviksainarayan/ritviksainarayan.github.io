# Google Scholar citations

[Update Google Scholar citations](https://github.com/ritviksainarayan/ritviksainarayan.github.io/actions/workflows/scholar-citations.yml) checks the [public profile](https://scholar.google.com/citations?user=sLscPDIAAAAJ&hl=en) once at 06:17 UTC each day. It also runs when its code changes on main. Use **Run workflow** on main for a manual refresh.

The job writes [citations.json](https://raw.githubusercontent.com/ritviksainarayan/ritviksainarayan.github.io/scholar-citations/citations.json) to the dedicated scholar-citations branch with the built-in GitHub token. It needs no personal token or API key. The site reads this small file when Research opens. Each paper's date records the last successful check, even if the count stayed the same. The count and date saved in the site are available offline.

## If an update is late

The feed’s `_check` entry records the attempt date and any paper IDs that could not be verified. The job warns on an incomplete check and fails if any missing count is older than yesterday. Neither case replaces a previous count with zero. If Google returns a challenge, leave it for the next scheduled check. For a persistent mismatch, check the profile's article links and run the tests with `python3 -B -m unittest discover -s .github/scripts` on Python 3.10 or newer.

Each new day's check creates a dated snapshot on the data branch. Repeating an identical check on the same day creates no duplicate commit. [GitHub may disable scheduled runs after 60 days of repository inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). If GitHub disables the schedule, select **Enable workflow** and **Run workflow** on its Actions page.

## Local recovery

`python3 -B .github/scripts/publish_if_stale.py` checks whether every paper already has a verified count for today (UTC). If so, it exits before contacting Scholar. Otherwise it checks the public profile once and pushes only the recovered citation data using the local Git login. It works in a temporary checkout and never publishes local site edits. It requires Python 3.10 or newer and write access to the data branch. On macOS, use `SSL_CERT_FILE=/etc/ssl/cert.pem` if Python needs the system certificate bundle.

## Adding a paper

Map its unversioned arXiv ID to the last part of `citation_for_view` in the paper's profile link in `PAPERS` in `.github/scripts/update_scholar.py`. Include the paper's Scholar cluster as a string in the website’s `scholarCluster` field. The link on the profile uses `cites=` for a cited paper. For an uncited paper, use the `cluster=` value under **All versions**. The updater reads the public profile’s first page only.
