# Release

`release` ships a version from your conventional commits without you putting the changelog together by hand. One run of `/wbc:release` works out the version, writes the changelog, and merges, tags and publishes the release.

## Why

Working out the next version, writing the changelog and tagging the right commit by hand is slow and easy to get wrong: a missed manifest, a tag on the wrong commit, a changelog that repeats the last release.

## What

It works on GitHub, from the commits on origin's default branch since the last version tag, cutting its branch with `new-branch.sh`, committing through `commit` and opening its PR through `pr`.

## Decisions

- **One pass, with no stop for edits**: Why: running the command is your say-so, and the stop was only ever answered with a go.
- **The version comes from the commits unless you name one**, worked out by a script: Why: the commits record what changed, and version logic written as prose was easy to get wrong.
- **GitHub only, and a stopped release is yours to finish**: Why: you release only on GitHub, and no release has stopped partway. Both can come back if you need them.
- **Commit subjects word for word**: Why: reworded lines lost their `feat!:` or `fix:` prefix.
- **The release commit lands as `chore(release): v<version>`, through `commit`**: Why: the next release skips commits by that subject, and going through `commit` gives it the same co-author line as every other commit.
- **The tag goes on the merged commit on origin's default branch, looked for on origin too**: Why: tagging a local-only commit once failed a release.
- **Pre-release tags don't count as the last release**: Why: one made the next release skip a version.

## Acceptance criteria

- Only you start it; with no `origin`, or on GitLab, it says it can't release and stops.
- A breaking change bumps the major (the minor below 1.0.0), a feature the minor, a fix the patch; no tag yet gives 0.1.0; a version or bump you name wins, and it says when the commits called for another.
- One run leaves a merged release PR, a tag on the merged commit, and a published release whose notes are the new changelog section: version, date, a short theme, a compare link and each commit's subject, linked, under Breaking, Features, Fixes or Other.
- The release commit holds only the changelog and version files, with the same co-author line `commit` writes.
- A version already tagged, or a release still under way, stops a new run, which says so.

## Out of scope

- Maintenance-branch releases, backports, hotfixes and deploys.
- A stop for editing the changelog, resuming a stopped release, releases on GitLab, and other changelog shapes.
