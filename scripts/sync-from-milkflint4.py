#!/usr/bin/env python3
"""Bring what changed in MilkFlint4 over to MilkFlint2.

    python3 scripts/sync-from-milkflint4.py [--from REPO] [--to v3.2.8] [--dry-run]

A three-way merge: the MilkFlint4 commit that this tree has already (in
milkflint/milkflint4-sync.json), the new one, and this tree. What MilkFlint2
does in its own way stays. Before the merge the names of the Flint 4 become
those of the Flint 2 ("words"), and what the Flint 2 does not have ("skip") is
left out of both sides. The result is in the working tree and is not committed.
Where both changed the same lines, the file has conflict markers and the exit
status is 1.

The built UI (htdocs) is not merged: build it again afterwards.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "milkflint/milkflint4-sync.json"
REMOTE = "https://github.com/REFFIXX/MilkFlint4.git"


def git(*args: str, data: bytes | None = None, env: dict[str, str] | None = None, ok: tuple[int, ...] = (0,)) -> bytes:
    run = subprocess.run(["git", "-C", str(ROOT), *args], input=data, stdout=subprocess.PIPE, env={**os.environ, **(env or {})})
    if run.returncode not in ok:
        raise SystemExit(f"git {' '.join(args[:3])} failed")
    return run.stdout


def rename(text: bytes, words: list[list[str]]) -> bytes:
    for old, new in words:
        text = text.replace(old.encode(), new.encode())
    return text


def skipped(path: str, skip: list[str]) -> bool:
    return any(path == s or path.startswith(f"{s}/") or fnmatch.fnmatch(path, s) for s in skip)


def flint2_tree(commit: str, state: dict) -> str:
    """The shared files of a MilkFlint4 commit, with the names of the Flint 2, as a git tree."""
    entries = []
    for row in git("ls-tree", "-r", "-z", commit, "--", *state["paths"]).split(b"\0"):
        if not row:
            continue
        head, path = row.split(b"\t", 1)
        mode, kind, sha = head.decode().split()
        name = rename(path, state["words"]).decode()
        if kind == "blob" and not skipped(name, state["skip"]):
            entries.append((mode, sha, name))
    # all files in one go: cat-file and fast-import would each need a process per file
    blobs = git("cat-file", "--batch", data="".join(f"{sha}\n" for _, sha, _ in entries).encode())
    rows, at = [], 0
    with tempfile.TemporaryDirectory() as folder:
        changed = []
        for number, (mode, sha, name) in enumerate(entries):
            end = blobs.index(b"\n", at)
            size = int(blobs[at:end].split()[2])
            text = blobs[end + 1 : end + 1 + size]
            at = end + 2 + size
            new = text if b"\0" in text else rename(text, state["words"])
            if new != text:
                (Path(folder) / str(number)).write_bytes(new)
                changed.append(number)
        shas = git("hash-object", "-w", "--no-filters", "--stdin-paths", data="".join(f"{folder}/{n}\n" for n in changed).encode()).decode().split()
        renamed = dict(zip(changed, shas))
        for number, (mode, sha, name) in enumerate(entries):
            rows.append(f"{mode} {renamed.get(number, sha)}\t{name}\n")
        index = {"GIT_INDEX_FILE": f"{folder}/index"}
        git("update-index", "--index-info", data="".join(rows).encode(), env=index)
        return git("write-tree", env=index).decode().strip()


def commit_of(tree: str) -> str:
    who = {f"GIT_{role}_{what}": value for role in ("AUTHOR", "COMMITTER") for what, value in (("NAME", "sync"), ("EMAIL", "sync@localhost"), ("DATE", "2026-01-01T00:00:00Z"))}
    return git("commit-tree", tree, "-m", "sync", env=who).decode().strip()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--from", dest="source", default=REMOTE, help="the MilkFlint4 repository")
    parser.add_argument("--to", default="main", help="the tag or branch to bring over (default: main)")
    parser.add_argument("--dry-run", action="store_true", help="only list the files that would change")
    options = parser.parse_args()
    if git("status", "--porcelain", "--untracked-files=no").strip():
        raise SystemExit("commit or put away your changes first")

    state = json.loads(STATE.read_text())
    git("fetch", "-q", "--no-tags", options.source, "+refs/tags/v*:refs/milkflint4/tags/v*", "+refs/heads/main:refs/milkflint4/main")
    def resolve(name: str) -> str:
        ref = f"refs/milkflint4/tags/{name}" if re.fullmatch(r"v[\d.]+", name) else "refs/milkflint4/main" if name == "main" else name
        return git("rev-parse", "--verify", f"{ref}^{{commit}}").decode().strip()
    old, new = resolve(state["commit"]), resolve(options.to)
    if old == new:
        print("nothing new")
        return 0

    base, theirs = commit_of(flint2_tree(old, state)), commit_of(flint2_tree(new, state))
    changed = git("diff", "--name-status", "--no-renames", base, theirs).decode().splitlines()
    print(f"{state['commit'][:12]} -> {options.to}: {len(changed)} shared files changed")
    if options.dry_run:
        print("\n".join(changed))
        return 0
    out = git("merge-tree", "--write-tree", "--name-only", "--no-messages", "-z", f"--merge-base={base}", "HEAD", theirs, ok=(0, 1)).decode().split("\0")
    tree, conflicts = out[0], sorted({path for path in out[1:] if path})
    git("read-tree", "-m", "-u", "HEAD", tree)
    state["commit"] = options.to if options.to.startswith("v") else new
    STATE.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n")
    for path in conflicts:
        print(f"conflict: {path}")
    print("merged; build the UI again" if not conflicts else f"{len(conflicts)} files need a person")
    return 1 if conflicts else 0


if __name__ == "__main__":
    sys.exit(main())
