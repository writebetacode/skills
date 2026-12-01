Ship it; a stopped release resumes at its first step not done (commit made, PR open or merged, tag pushed):

1. Version = the newest version heading as edited, never Unreleased. Set the version files and the section's links to match.
2. Stage `CHANGELOG.md` and the version files by path; commit only them as `chore(release): v<version>`.
3. `pr` skill: open, titled `chore(release): v<version>` (Summary: the bold title and compare link), then merge with a merge commit; refused because the repo allows only squash merges → merge again, squashing. Either way the release commit lands as `chore(release): v<version>`: the next release skips commits by that subject, and under any other it'd list this one under Other.
4. Fetch; the merge commit not on `origin/<default>` (`git merge-base --is-ancestor`) → stop. Annotated tag `v<version>` on it, unless a stopped run already made it; push it.
5. Release named `v<version>`; notes = the section minus its heading.
6. Reply: the release's URL, the version and its theme.
