from contextlib import redirect_stdout
from io import StringIO
import unittest
from unittest.mock import Mock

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
