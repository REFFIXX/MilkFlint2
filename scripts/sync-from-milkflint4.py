#!/usr/bin/env python3
"""Bring what changed in MilkFlint4 over to MilkFlint2.

    python3 scripts/sync-from-milkflint4.py [--from REPO] [--to v3.2.8] [--release] [--dry-run]

A three-way merge: the MilkFlint4 commit that this tree has already (in
milkflint/milkflint4-sync.json), the new one, and this tree. What MilkFlint2
does in its own way stays. Before the merge the names of the Flint 4 become
those of the Flint 2 ("words") in the files of MilkFlint itself ("paths"), but
not in those that describe each router by its own name ("as_is"). The
files of OpenWrt come over as they are, so the core is the same in both. What
the Flint 2 does not have ("skip") is left out of both sides. The result is in the working tree and is not committed.
Where both changed the same lines, the file has conflict markers and the exit
status is 1.

The built UI (htdocs) is not merged: build it again afterwards.

    python3 scripts/sync-from-milkflint4.py --drift [--accept]

Says which shared files differ more from MilkFlint4 than milkflint/own-changes.json
allows. A fix that both routers can use goes into MilkFlint4 first: here it would
stay unseen there. Only what is about this board is accepted.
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
OWN = ROOT / "milkflint/own-changes.json"
REMOTE = "https://github.com/REFFIXX/MilkFlint4.git"


def git(*args: str, data: bytes | None = None, env: dict[str, str] | None = None, ok: tuple[int, ...] = (0,)) -> bytes:
    run = subprocess.run(["git", "-C", str(ROOT), *args], input=data, stdout=subprocess.PIPE, env={**os.environ, **(env or {})})
    if run.returncode not in ok:
        raise SystemExit(f"git {' '.join(args[:3])} failed")
    return run.stdout


def rename(text: bytes, words: list[list[str]]) -> bytes:
    for old, new in words:
        # a link to an issue or a pull request stays a link to MilkFlint4
        text = re.sub(re.escape(old.encode()) + rb"(?!/(?:issues|pull)/\d)", lambda _: new.encode(), text)
    return text


def skipped(path: str, skip: list[str]) -> bool:
    return any(path == s or path.startswith(f"{s}/") or fnmatch.fnmatch(path, s) for s in skip)


def flint2_tree(commit: str, state: dict) -> str:
    """The files of a MilkFlint4 commit, its own ones with the names of the Flint 2, as a git tree."""
    entries, ours = [], []
    for row in git("ls-tree", "-r", "-z", commit).split(b"\0"):
        if not row:
            continue
        head, path = row.split(b"\t", 1)
        mode, kind, sha = head.decode().split()
        mine = skipped(path.decode(), state["paths"]) and not skipped(path.decode(), state["as_is"])
        name = (rename(path, state["words"]) if mine else path).decode()
        if kind == "blob" and not skipped(name, state["skip"]):
            (ours if mine else entries).append((mode, sha, name))
    core = [f"{mode} {sha}\t{name}\n" for mode, sha, name in entries]
    entries = ours
    # all files in one go: cat-file and fast-import would each need a process per file
    blobs = git("cat-file", "--batch", data="".join(f"{sha}\n" for _, sha, _ in entries).encode())
    rows, at = core, 0
    with tempfile.TemporaryDirectory() as folder:
        changed = []
        for number, (mode, sha, name) in enumerate(entries):
            end = blobs.index(b"\n", at)
            size = int(blobs[at:end].split()[2])
            text = blobs[end + 1 : end + 1 + size]
            at = end + 2 + size
            new = text if b"\0" in text else rename(text, state["words"])
            if name == "milkflint/diffconfig":
                # each firmware has its own version
                new = re.sub(rb"\d+\.\d+\.\d+(?= build configuration)", b"X", new)
                new = re.sub(rb'(?m)^CONFIG_VERSION_NUMBER=.*', b'CONFIG_VERSION_NUMBER="X"', new)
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


def prepare_release(tag: str, state: dict) -> None:
    """The next version, with the notes of MilkFlint4 as a draft of its own notes."""
    diffconfig, readme = ROOT / "milkflint/diffconfig", ROOT / "README.md"
    text = diffconfig.read_text()
    old = re.search(r'^CONFIG_VERSION_NUMBER="([\d.]+)"', text, re.M)[1]
    major, minor, patch = old.split(".")
    new = f"{major}.{minor}.{int(patch) + 1}"
    text = text.replace(f'CONFIG_VERSION_NUMBER="{old}"', f'CONFIG_VERSION_NUMBER="{new}"')
    diffconfig.write_text(text.replace(f"{old} build configuration", f"{new} build configuration"))
    notes = rename(git("show", f"refs/milkflint4/tags/{tag}:docs/RELEASE-{tag[1:]}.md"), state["words"]).decode()
    notes = notes.replace(f"MilkFlint2 {tag[1:]}", f"MilkFlint2 {new}")
    notes = re.sub(r"Keep settings from 2\.0\.0 up to [\d.]+\. From stock, official OpenWrt, or 1\.x,", f"Keep settings from 1.0.0 up to {old}. From stock or official OpenWrt,", notes)
    (ROOT / f"docs/RELEASE-{new}.md").write_text(notes)
    text = readme.read_text().replace(f"**MilkFlint2 {old}**", f"**MilkFlint2 {new}**", 1)
    entry = f"### {new}\n\nWhat is new in MilkFlint4 {tag[1:]}, for the Flint 2. See [`docs/RELEASE-{new}.md`](docs/RELEASE-{new}.md).\n\n"
    readme.write_text(text.replace(f"### {old}\n", f"{entry}### {old}\n", 1))
    print(f"version {old} -> {new}")


def drift(state: dict, accept: bool) -> int:
    """Shared files with more lines of their own than the list allows."""
    base = state["commit"]
    # a tag here is one of this repository: that name must not be looked up at home
    if base.startswith("v") or subprocess.run(["git", "-C", str(ROOT), "cat-file", "-e", f"{base}^{{commit}}"], stderr=subprocess.DEVNULL).returncode != 0:
        git("fetch", "-q", "--no-tags", "--depth=1", REMOTE, base)
        base = git("rev-parse", "--verify", "FETCH_HEAD^{commit}").decode().strip()
    theirs = flint2_tree(base, state)
    own = {}
    # with the files as they are now: --accept before the commit wrote down the state before the change
    for row in git("diff", "--numstat", "--no-renames", "-z", theirs).decode().split("\0"):
        if not row:
            continue
        added, removed, path = row.split("\t", 2)
        if not skipped(path, state["skip"]):
            own[path] = 1 if added == "-" else int(added) + int(removed)
    if accept:
        OWN.write_text(json.dumps(own, indent=1, sort_keys=True) + "\n")
        print(f"{len(own)} files with lines of their own")
        return 0
    known = json.loads(OWN.read_text())
    wrong = [f"{path}: {n} lines differ, {known.get(path, 0)} are known" for path, n in sorted(own.items()) if n > known.get(path, 0)]
    for line in wrong:
        print(line)
    if wrong:
        print("\nIs it a fix that MilkFlint4 can use too? Then it goes there first, and comes here with a sync.")
        print("Is it only about this board? Then: python3 scripts/sync-from-milkflint4.py --drift --accept")
        return 1
    print(f"drift: ok ({len(own)} files with known lines of their own)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--from", dest="source", default=REMOTE, help="the MilkFlint4 repository")
    parser.add_argument("--to", default="main", help="the tag or branch to bring over (default: main)")
    parser.add_argument("--dry-run", action="store_true", help="only list the files that would change")
    parser.add_argument("--release", action="store_true", help="also set the next version, with a draft of its notes")
    parser.add_argument("--drift", action="store_true", help="only check that no shared file drifts away from MilkFlint4")
    parser.add_argument("--accept", action="store_true", help="with --drift: write down what differs now")
    options = parser.parse_args()
    if options.drift:
        return drift(json.loads(STATE.read_text()), options.accept)
    if git("status", "--porcelain", "--untracked-files=no").strip():
        raise SystemExit("commit or put away your changes first")

    state = json.loads(STATE.read_text())
    git("fetch", "-q", "--no-tags", options.source, "+refs/tags/v*:refs/milkflint4/tags/v*", "+refs/heads/main:refs/milkflint4/main")
    if options.to != "main" and not re.fullmatch(r"v[\d.]+", options.to):
        # a branch or commit that is not on main yet
        git("fetch", "-q", "--no-tags", options.source, f"+{options.to}:refs/milkflint4/other")
        options.to = "refs/milkflint4/other"
    def resolve(name: str) -> str:
        ref = f"refs/milkflint4/tags/{name}" if re.fullmatch(r"v[\d.]+", name) else "refs/milkflint4/main" if name == "main" else name
        return git("rev-parse", "--verify", f"{ref}^{{commit}}").decode().strip()
    old, new = resolve(state["commit"]), resolve(options.to)
    if old == new:
        print("nothing new")
        return 0

    base, theirs = commit_of(flint2_tree(old, state)), commit_of(flint2_tree(new, state))
    changed = git("diff", "--name-status", "--no-renames", base, theirs).decode().splitlines()
    print(f"{state['commit'][:12]} -> {options.to}: {len(changed)} files changed")
    if options.dry_run:
        print("\n".join(changed))
        return 0
    out = git("merge-tree", "--write-tree", "--name-only", "--no-messages", "-z", f"--merge-base={base}", "HEAD", theirs, ok=(0, 1)).decode().split("\0")
    tree, conflicts = out[0], sorted({path for path in out[1:] if path})
    git("read-tree", "-m", "-u", "HEAD", tree)
    state["commit"] = options.to if options.to.startswith("v") else new
    STATE.write_text(re.sub(r'"commit": "[^"]*"', f'"commit": "{state["commit"]}"', STATE.read_text(), count=1))
    if options.release:
        prepare_release(options.to, state)
    for path in conflicts:
        print(f"conflict: {path}")
    print("merged; build the UI again" if not conflicts else f"{len(conflicts)} files need a person")
    return 1 if conflicts else 0


if __name__ == "__main__":
    sys.exit(main())
