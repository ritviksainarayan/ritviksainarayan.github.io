"""Test local recovery against a throwaway repository with no network access."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from publish_if_stale import BRANCH, publish
from update_scholar import PAPERS


class BackupTests(unittest.TestCase):
    def test_recovery_is_scoped_and_skips_current_data(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            repo = base / "data.git"

            def git(*args):
                return subprocess.check_output(["git", *args], cwd=folder, text=True).strip()

            git("init", "-q", "--bare", str(repo))
            git("init", "-q", "-b", BRANCH)
            (base / "citations.json").write_text("{}")
            git("add", "citations.json")
            git("-c", "user.name=Tests", "-c", "user.email=tests@example.org", "commit", "-q", "-m", "Initial")
            git("push", "-q", str(repo), BRANCH)
            day = "2026-12-23"
            sample = {key: {"count": 1, "updated": day} for key in PAPERS}
            sample["_check"] = {"date": day, "missing": []}
            with patch("publish_if_stale.refresh", return_value=sample) as check:
                for i in range(2):
                    output = base / str(i)
                    output.mkdir()
                    publish(output, day, repo.as_uri())
                check.assert_called_once_with({}, day)
            ref = BRANCH + ":citations.json"
            self.assertEqual(json.loads(git("--git-dir", str(repo), "show", ref)), sample)
            self.assertEqual(git("--git-dir", str(repo), "rev-list", "--count", BRANCH), "2")
