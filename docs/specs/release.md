# Release

`release` ships a version from your conventional commits without you putting the changelog together by hand. One run of `/wbc:release` works out the version, writes the changelog, and merges, tags and publishes the release.

## Why

Working out the next version, writing the changelog and tagging the right commit by hand is slow and easy to get wrong: a missed manifest, a tag on the wrong commit, a changelog that repeats the last release.

## What

It works on GitHub, from the commits on origin's default branch since the last version tag, making its branch through `branch` and its PR through `pr`.

## Behaviour

- Only you start it. A repo with no origin, or on GitLab, can't be released, and it says so.
- The next version comes from the commits since the last `v1.2.3`-style tag: a breaking change bumps the major (the minor below 1.0.0), a feature the minor, a fix or performance change the patch; no tag yet gives 0.1.0.
- A version or bump you name wins, and it says when the commits called for something else. No commit calling for a release, and none named → it says why and stops; no commits at all → it stops whatever you name.
- One run goes to the end: a release branch, a changelog section, the version in every manifest and lockfile that holds it, a commit of only those, a PR, the merge, a tag on the merged commit, and a published release with the section as its notes.
- It stops only when something fails, saying why.
- The section has the version and date, a short bold theme, a compare link, and each commit's subject word for word, linked, under Breaking, Features, Fixes or Other.
- A version already tagged, here or on origin, stops a new release.
- A release still under way, its branch there or the newest changelog version untagged, stops a new run, which says so and leaves it to you.
- Its reply links the release and names the version and theme.

## Sketch

```md
## 1.4.0 — 2026-12-01

**Saved searches, and faster checkout**
[v1.3.0...v1.4.0](<compare link>)

### Features

- feat(ABC-123): Add saved searches ([1a2b3c4](<commit link>))
```

## Decisions

- **One pass, with no stop for edits**: Why: running the command is your say-so, and the stop was only ever answered with a go.
- **The version comes from the commits unless you name one**: Why: the commits record what changed.
- **GitHub only, and a stopped release is yours to finish**: Why: you release only on GitHub, and no release has stopped partway; resuming took a path through every step. Both can come back if you need them.
- **A script works out the version**: Why: version logic written as prose was easy to get wrong.
- **Commit subjects word for word**: Why: reworded lines lost their `feat!:` or `fix:` prefix.
- **The release commit lands as `chore(release): v<version>`**: Why: the next release skips commits by that subject.
- **The tag goes on the merged commit on origin's default branch, looked for on origin too**: Why: tagging a local-only commit once failed a release, and a tag pushed from another clone turned up only after the merge.
- **Pre-release tags don't count as the last release**: Why: one made the next release skip a version.

## Out of scope

- Maintenance-branch releases, backports, hotfixes and deploys.
- A stop for editing the changelog, and resuming a stopped release.
- Releases on GitLab.
- Changelogs in another shape, like Keep a Changelog's with its Unreleased section.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
