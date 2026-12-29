Ship the version prepare.md drafted:

1. Stage by path the changelog, as `wbc release changelog` printed it, those `wbc release version` printed and each whose `check:` line you changed; `commit` skill: only them, subject `chore(release): v<version>`, no bullets.
2. `pr` skill: open, titled `chore(release): v<version>` (Summary: the bold title and compare link), pushed with `--no-follow-tags`, the user's other tags being theirs to publish; then merge with a merge commit; refused because the repo allows only squash merges → merge again, squashing. Either way the release commit lands as `chore(release): v<version>`: the next release skips commits by that subject.
3. `wbc release tag <version> <the commit the merge says it merged as>`: it tags and pushes, only once that commit is on `origin/<default>`.
4. `wbc release publish <version>`: its notes are the version's changelog section, and it prints the release's URL.
5. Reply: the release's URL, the version and its theme.
