Ship the version prepare.md drafted:

1. Stage `CHANGELOG.md` and the files `set-version.sh` changed by path; `commit` skill: only them, subject `chore(release): v<version>`, no bullets.
2. `pr` skill: open, titled `chore(release): v<version>` (Summary: the bold title and compare link), then merge with a merge commit; refused because the repo allows only squash merges → merge again, squashing. Either way the release commit lands as `chore(release): v<version>`: the next release skips commits by that subject, and under any other it'd list this one under Other.
3. Fetch; the merge commit not on `origin/<default>` (`git merge-base --is-ancestor`) → stop. Annotated tag `v<version>` on it; push it.
4. Release named `v<version>`, its notes `<this skill's base directory>/notes.sh <version>`'s output in a file (exit 1 → stop).
5. Reply: the release's URL, the version and its theme.
