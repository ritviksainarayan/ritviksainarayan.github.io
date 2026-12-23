from contextlib import redirect_stdout
from io import StringIO
import unittest
from unittest.mock import Mock, call, patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

from update_scholar import AUTHOR, PAPERS, refresh

DAY = "2026-12-23"
PREVIOUS = {"2605.04141": {"count": 3, "updated": "2026-12-22", "cluster": "12841144354699666887"}}


def row(paper, count, cluster):
    key = PAPERS[paper]
    href = f"/scholar?hl=en&amp;cites={cluster}" if cluster else ""
    return f"""<tr class="gsc_a_tr"><td class="gsc_a_t">
        <a class="gsc_a_at" href="/citations?citation_for_view={AUTHOR}:{key}">Paper</a>
        </td><td class="gsc_a_c"><a class="gsc_a_ac gs_ibl" href="{href}">{count}</a></td></tr>"""


class RefreshTests(unittest.TestCase):
    def test_complete_profile_updates_verification_date_even_without_a_new_citation(self):
        html = row("2605.04141", "3", "12841144354699666887")
        html += "".join(row(p, "", "") for p in PAPERS if p != "2605.04141")
        fetch = Mock(return_value=html)
        data = refresh(PREVIOUS, DAY, fetch)
        fetch.assert_called_once_with()
        self.assertEqual(data["_check"], {"date": DAY, "missing": []})
        self.assertEqual(data["2605.04141"], dict(PREVIOUS["2605.04141"], updated=DAY))
        self.assertEqual(data["2610.27484"], {"count": 0, "updated": DAY})

    def test_api_profile_uses_raw_scholar_html_without_a_second_request(self):
        html = row("2605.04141", "3", "12841144354699666887")
        html += "".join(row(p, "", "") for p in PAPERS if p != "2605.04141")
        with patch("update_scholar.build_opener") as opener:
            request = opener.return_value.open
            response = request.return_value.__enter__.return_value
            response.status = 200
            response.headers.get_content_type.return_value = "text/html"
            response.headers.get_content_charset.return_value = "utf-8"
            response.read.return_value = html.encode()
            data = refresh(PREVIOUS, DAY, api_key="test-key")
            request.assert_called_once()
            url = urlsplit(request.call_args.args[0].full_url)
            self.assertEqual(url.hostname, "serpapi.com")
            self.assertEqual(parse_qs(url.query), {
                "engine": ["google_scholar_author"], "author_id": [AUTHOR],
                "hl": ["en"], "output": ["html"], "api_key": ["test-key"]})
        self.assertEqual(data["_check"]["missing"], [])
        self.assertEqual(data["2605.04141"]["cluster"], "12841144354699666887")
        self.assertEqual(data["2610.27484"]["count"], 0)

    def test_partial_api_result_can_be_completed_by_direct_profile(self):
        fetch = Mock(side_effect=[row("2605.04141", "4", "123"),
                                  row("2605.04141", "3", "123") + row("2509.12315", "10", "456")])
        data = refresh(PREVIOUS, DAY, fetch, api_key="test-key")
        self.assertEqual(fetch.call_args_list, [call("test-key"), call()])
        self.assertEqual(data["2605.04141"]["count"], 4)
        self.assertEqual(data["2509.12315"]["count"], 10)

    def test_both_services_unavailable_preserves_counts_and_redacts_credentials(self):
        fetch = Mock(side_effect=[HTTPError("https://example.org/?key=SECRET", 401, "SECRET", {}, None),
                                  HTTPError("https://example.org", 403, "Forbidden", {}, None)])
        with redirect_stdout(StringIO()) as log:
            data = refresh(PREVIOUS, DAY, fetch, api_key="SECRET")
        self.assertEqual(data["2605.04141"], PREVIOUS["2605.04141"])
        self.assertEqual(data["_check"]["missing"], sorted(PAPERS))
        self.assertNotIn("SECRET", log.getvalue())

    def test_partial_results_preserve_only_missing_observations(self):
        data = refresh(PREVIOUS, DAY, lambda: row("2509.12315", "12", "11074937957698031041"))
        self.assertEqual(data["2605.04141"], PREVIOUS["2605.04141"])
        self.assertEqual(data["2509.12315"]["count"], 12)
        self.assertIn("2605.04141", data["_check"]["missing"])
        self.assertNotIn("2509.12315", data["_check"]["missing"])

    def test_errors_and_unreliable_pages_leave_counts_and_dates_untouched(self):
        for fn in (Mock(side_effect=TimeoutError), lambda: "captcha",
                   lambda: "".join(row(p, "", "") for p in PAPERS)):
            with redirect_stdout(StringIO()):
                result = refresh(PREVIOUS, DAY, fn)
            self.assertEqual(result.pop("_check")["missing"], sorted(PAPERS))
            self.assertEqual(result, PREVIOUS)


if __name__ == "__main__":
    unittest.main()
