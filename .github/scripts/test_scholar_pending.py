"""No network or live identifiers are used in these tests."""
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import Mock

from scholar_pending import QUEUE, add_verified, citing_list, fingerprint, read_queue, reconcile

PAPER = "2401.12345"
TITLE = "Testing a Very Long-Period Binary"
DOI = "10.1234/AbC"
DAY = "2026-12-23"


def page(rows, count):
    return {"search_metadata": {"status": "Success"}, "search_parameters": {"cites": "123"},
            "search_information": {"total_results": count}, "organic_results": rows}


class PendingTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.feed = self.root / "citations.json"
        self.feed.write_text(json.dumps({PAPER: {"count": 3, "cluster": "123", "updated": DAY},
                                         "_check": {"date": DAY, "missing": []}}))
        self.record = dict(paper=PAPER, checkedCount=3, title=TITLE, doi=DOI, arxiv="2601.12345")
        with redirect_stdout(StringIO()):
            add_verified(self.root, self.record)
        self.data = json.loads(self.feed.read_text())
        self.queue = read_queue(self.root, self.data)
        self.entry = self.data[PAPER]

    def test_only_fingerprints_are_stored_and_duplicates_are_rejected(self):
        self.assertEqual((self.entry["count"], self.entry["verifiedCount"]), (3, 4))
        for field in ("title", "doi", "arxiv"):
            self.assertNotIn(self.record[field], self.feed.read_text() + (self.root / QUEUE).read_text())
            duplicate = dict(self.record, doi="10.1234/new", arxiv="2602.12345", title="Another unrelated title")
            duplicate[field] = self.record[field]
            with self.assertRaises(ValueError):
                add_verified(self.root, duplicate)
        with self.assertRaises(ValueError):
            add_verified(self.root, dict(self.record, checkedCount=0))

    def test_only_the_paper_with_an_increase_needs_a_lookup(self):
        other = "2402.12345"
        self.data[other] = {"count": 2, "cluster": "456", "updated": DAY}
        self.queue[other] = {"baseline": 1, "papers": [[fingerprint("doi", "10.1234/other")]]}
        lookup = Mock(return_value=set())
        reconcile(self.data, self.queue, "test", lookup)
        lookup.assert_called_once_with("456", 2, "test")
        self.assertEqual(self.entry["verifiedCount"], 4)
        self.assertEqual(self.data[other]["verifiedCount"], 3)
        self.assertEqual(self.queue[other]["baseline"], 2)
        lookup.reset_mock()
        reconcile(self.data, self.queue, "test", lookup)
        lookup.assert_not_called()

    def test_decrease_resets_threshold_without_a_lookup(self):
        lookup = Mock(return_value=set())
        for count in (2, 0):
            self.entry["count"] = count
            reconcile(self.data, self.queue, "test", lookup)
            lookup.assert_not_called()
            self.assertEqual(self.queue[PAPER]["baseline"], count)
            self.assertEqual(self.entry["verifiedCount"], count + 1)
        self.entry["count"] = 1
        reconcile(self.data, self.queue, "test", lookup)
        lookup.assert_called_once_with("123", 1, "test")

    def test_failed_lookup_retries_until_the_increase_is_resolved(self):
        self.entry["count"] = 4
        lookup = Mock(side_effect=[TimeoutError, {fingerprint("doi", DOI)}])
        with redirect_stdout(StringIO()):
            reconcile(self.data, self.queue, None, lookup)
            lookup.assert_not_called()
            reconcile(self.data, self.queue, "test", lookup)
        self.assertEqual(self.queue[PAPER]["baseline"], 3)
        self.assertNotIn("verifiedCount", self.entry)
        reconcile(self.data, self.queue, "test", lookup)
        self.assertEqual(lookup.call_count, 2)
        self.assertEqual(self.queue, {})
        self.assertNotIn("verifiedCount", self.entry)

    def test_unrelated_increase_then_actual_match(self):
        self.entry["count"] = 4
        reconcile(self.data, self.queue, "test", lambda *_: set())
        self.assertEqual(self.entry["verifiedCount"], 5)
        self.assertIn(PAPER, self.queue)
        self.entry["count"] = 5
        reconcile(self.data, self.queue, "test", lambda *_: {fingerprint("doi", DOI)})
        self.assertEqual(self.queue, {})
        self.assertEqual(self.entry["count"], 5)
        self.assertNotIn("verifiedCount", self.entry)
        lookup = Mock()
        reconcile(self.data, self.queue, "test", lookup)
        lookup.assert_not_called()

    def test_missing_key_or_inconsistent_data_never_adds_a_blind_offset(self):
        with redirect_stdout(StringIO()) as log:
            for key in (None, "test"):
                for count in (3, 4, 5):
                    self.entry["count"] = count
                    reconcile(self.data, self.queue, key, Mock(side_effect=TimeoutError("SECRET")))
                    self.assertEqual(self.entry.get("verifiedCount", count), max(count, 4))
                    self.assertIn(PAPER, self.queue)
        self.assertNotIn("SECRET", log.getvalue())

    def test_missing_profile_row_prevents_removal(self):
        self.data["_check"]["missing"].append(PAPER)
        self.entry["count"] = 4
        lookup = Mock()
        reconcile(self.data, self.queue, "test", lookup)
        lookup.assert_not_called()
        self.assertEqual(self.queue[PAPER]["baseline"], 3)
        self.assertNotIn("verifiedCount", self.entry)

    def test_only_matching_paper_removed_on_increase(self):
        self.queue[PAPER]["papers"].append([fingerprint("doi", "10.1234/other")])
        self.entry["count"] = 4
        reconcile(self.data, self.queue, "test", lambda *_: {fingerprint("title", TITLE)})
        self.assertEqual(self.queue[PAPER]["papers"], [[fingerprint("doi", "10.1234/other")]])
        self.assertEqual(self.entry["verifiedCount"], 5)

    def test_either_version_or_normalized_title_matches_across_pages(self):
        first = {"result_id": "a", "title": "A different article"}
        for result in ({"link": "https://iopscience.iop.org/article/10.1234/abc/meta"},
                       {"resources": [{"link": "https://arxiv.org/pdf/2601.12345v2.pdf"}]},
                       {"title": "Testing a Very Long–Period Binary"}):
            second = {"result_id": "b", "title": "Updated title", **result}
            fetch = Mock(side_effect=[page([first], 2), page([second], 2)])
            found = citing_list("123", 2, "test", fetch)
            self.assertFalse(found.isdisjoint(self.queue[PAPER]["papers"][0]))
            fetch.assert_called_with("123", 1, "test")

    def test_wrong_cluster_or_incomplete_list_is_not_evidence(self):
        row = {"title": TITLE, "result_id": "a"}
        for result in (page([row], 1), page([row, row], 2), page([], 2),
                       dict(page([row], 2), search_parameters={"cites": "124"})):
            with self.assertRaises(ValueError):
                citing_list("123", 2, "test", lambda *_: result)
