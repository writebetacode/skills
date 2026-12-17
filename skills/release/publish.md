Ship the version prepare.md drafted:

1. Stage by path `CHANGELOG.md`, the files `set-version.sh` changed and each file whose `check:` line you changed; `commit` skill: only them, subject `chore(release): v<version>`, no bullets.
2. `pr` skill: open, titled `chore(release): v<version>` (Summary: the bold title and compare link), then merge with a merge commit; refused because the repo allows only squash merges → merge again, squashing. Either way the release commit lands as `chore(release): v<version>`: the next release skips commits by that subject, and under any other it'd list this one under Other.
3. `<this skill's base directory>/tag.sh <version> <merge commit>` (`merge commit` in [github.md](github.md)): it tags and pushes, only once that commit is on `origin/<default>` (exit 1 or 2 → its words; stop).
4. Release named `v<version>`, its notes `<this skill's base directory>/notes.sh <version>`'s output in a file (exit 1 → stop).
5. Reply: the release's URL, the version and its theme.
