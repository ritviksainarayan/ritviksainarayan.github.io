"""Optional local recovery. Only publish to the data branch if today's check is incomplete."""
import json
import os
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from update_scholar import PAPERS, refresh

REPO = "https://github.com/ritviksainarayan/ritviksainarayan.github.io.git"
BRANCH = "scholar-citations"


def publish(directory, today, repo=REPO):
    def git(*args):
        return subprocess.run(
            ["git", *args], cwd=directory, text=True, check=True,
            env={**os.environ, "GIT_TERMINAL_PROMPT": "0"}, timeout=50,
            stdout=subprocess.PIPE,
        ).stdout.strip()

    # This temporary checkout contains only the public data file, never website edits.
    git("clone", "--quiet", "--single-branch", "--branch", BRANCH, "--depth=1", repo, ".")
    path = Path(directory) / "citations.json"
    if git("ls-files") != path.name or path.is_symlink():
        raise ValueError("Unexpected data branch contents")
    previous = json.loads(path.read_text(encoding="utf-8"))
    if all(previous.get(k, {}).get("updated", "") >= today for k in PAPERS):
        print("Today's counts are already verified.")
        return

    data = refresh(previous, today)
    missing = data["_check"]["missing"]
    if len(missing) == len(PAPERS):
        raise RuntimeError("Scholar unavailable. No data was changed.")
    path.write_text(json.dumps(data, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    git("-c", "user.name=Ritvik Sai Narayan",
        "-c", "user.email=100477022+ritviksainarayan@users.noreply.github.com",
        "commit", "--quiet", "-m", f"Refresh Google Scholar counts for {today}", "--", path.name)
    git("push", "--quiet", "origin", f"HEAD:refs/heads/{BRANCH}")
    if missing:
        raise RuntimeError("Could not verify " + ", ".join(missing))
    print(f"Verified {len(PAPERS)} papers and published the snapshot for {today}.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        publish(directory, datetime.now(timezone.utc).date().isoformat())
