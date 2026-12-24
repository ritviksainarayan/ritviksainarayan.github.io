# Google Scholar citations

[Update Google Scholar citations](https://github.com/ritviksainarayan/ritviksainarayan.github.io/actions/workflows/scholar-citations.yml) checks the [public profile](https://scholar.google.com/citations?user=sLscPDIAAAAJ&hl=en) once at 06:17 UTC each day. It also runs when its code changes on main. Use **Run workflow** on main for a manual refresh.

The job writes [citations.json](https://raw.githubusercontent.com/ritviksainarayan/ritviksainarayan.github.io/scholar-citations/citations.json) to the dedicated scholar-citations branch with the built-in GitHub token. When configured, the Action uses one [SerpApi author query](https://serpapi.com/google-scholar-author-api) per refresh. It checks the public Scholar profile directly if the key is absent or the author response is incomplete. The site reads this small file when Research opens. Each paper's date records the last successful check, even if the count stayed the same. The count and date saved in the site are available offline.

## Research header

The Research header shows three all-time metrics from the same verified counts as the publication badges. Each versionless arXiv ID contributes once. The h-index is the largest number h for which at least h papers have h or more citations each. The i10-index counts papers with at least ten citations.

Run `node --test .github/scripts/test_citations.cjs` to check the calculations, header and offline fallback.

## If an update is late

The feed’s `_check` entry records the attempt date and any paper IDs that could not be verified. The job warns on an incomplete check and fails if any missing count is older than yesterday. Neither case replaces a previous count with zero. If Google returns a challenge, leave it for the next scheduled check. For a persistent mismatch, check the profile's article links and run the tests with `python3 -B -m unittest discover -s .github/scripts` on Python 3.10 or newer.

Each new day's check creates a dated snapshot on the data branch. Repeating an identical check on the same day creates no duplicate commit. [GitHub may disable scheduled runs after 60 days of repository inactivity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). If GitHub disables the schedule, select **Enable workflow** and **Run workflow** on its Actions page.

## Local recovery

`python3 -B .github/scripts/publish_if_stale.py` checks whether every paper already has a verified count for today (UTC). If so, it exits before contacting Scholar. Otherwise it checks the public profile once and pushes only the recovered citation data and any reconciled fingerprints using the local Git login. It works in a temporary checkout and never publishes local site edits. It requires Python 3.10 or newer and write access to the data branch. On macOS, use `SSL_CERT_FILE=/etc/ssl/cert.pem` if Python needs the system certificate bundle.

## Adding a paper

Map its unversioned arXiv ID to the last part of `citation_for_view` in the paper's profile link in `PAPERS` in `.github/scripts/update_scholar.py`. Include the paper's Scholar cluster as a string in the website’s `scholarCluster` field. The link on the profile uses `cites=` for a cited paper. For an uncited paper, use the `cluster=` value under **All versions**. The updater reads the public profile’s first page only.

## Independently verified citations

Keep the existing button linked to Google Scholar. The Research page reads only `citations.json`. The `count` field is always the raw Scholar number. An optional `verifiedCount` is the total supported by the latest checked list and additional verified works. The page uses the larger value. It never adds the two counts together.

For a missing citation, check the citing paper’s references and compare both its preprint and journal version against the target paper’s Scholar **Cited by** list. Supply the target arXiv ID, that list’s current count, and the citing work’s full title and identifiers. One record represents one distinct citing work. Include both identifiers when available.

From the website checkout, clone the data branch in a separate temporary directory. Use a local input file outside both repositories, with this structure and the actual values substituted.

```json
{
  "paper": "2401.12345",
  "checkedCount": 3,
  "title": "Full title of the citing paper",
  "doi": "10.1234/example",
  "arxiv": "2601.12345"
}
```

```sh
script="$PWD/.github/scripts/scholar_pending.py"
input="/absolute/path/to/verified-citation.json"
data=$(mktemp -d)
git clone --single-branch --branch scholar-citations "$(git remote get-url origin)" "$data"
cd "$data"
python3 -B "$script" < "$input"
git diff -- citations.json
git add -- .pending.json citations.json
git commit -m "Record independently verified citation"
git push origin HEAD:scholar-citations
```

The data branch is public. Its `.pending.json` contains the target ID, baseline, and SHA-256 fingerprints of the normalized citing identifiers and title. Fingerprints minimize disclosure but are not encryption. Never commit the input file. The website does not fetch the queue. If the branch advanced, repeat with a fresh checkout and current list instead of forcing a push.

### Automatic removal

Add `SERPAPI_KEY` as a GitHub Actions repository secret for [Scholar citing-list queries](https://serpapi.com/google-scholar-api). The daily profile check covers all papers in one query. The Action fetches a paper’s citing list only when it has pending works and its raw Scholar count rises above its saved baseline. It reads up to five pages of 20 results for that paper.

When the full list agrees with the profile, the Action removes matches by DOI, arXiv ID or normalized full title. It saves the new baseline even if the increase came from an unrelated work. A verified drop lowers the baseline without fetching the list, so a rebound triggers a check. If Scholar replaces one citation with another at the same count, a pending match can remain in the displayed total until the next increase.

If the secret is missing, a lookup fails, or the list is incomplete, the Action keeps the pending entries and the previous baseline. It retries on the next refresh while the count is still above that baseline. Until then the site displays the larger of the Scholar count and the previously verified total to avoid counting a new citation twice.
