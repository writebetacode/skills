# Release

`release` ships a version from your conventional commits without you putting the changelog together by hand. `/wbc:release` drafts the changelog and bumps the version for you to edit, and `/wbc:release go` merges, tags and publishes it.

## Why

Working out the next version, writing the changelog and tagging the right commit by hand is slow and easy to get wrong: a missed manifest, a tag on the wrong commit, a changelog that repeats the last release's entries.

## What

It works on GitHub and GitLab, from the commits on origin's default branch since the last version tag. It makes its branch through `branch` and its PR through `pr`.

## Behaviour

- Claude never starts it on its own.
- The next version comes from the commits since the last `v1.2.3`-style tag: a breaking change bumps the major version (the minor one below 1.0.0), a feature the minor, a fix or performance change the patch. With no tag yet, it's 0.1.0.
- If no commit calls for a release, it says so and why, and stops.
- The first pass makes a release branch, adds a changelog section and sets the version in every manifest that holds it, hidden folders and lockfiles included. Then it stops for you to review and edit, with nothing committed or pushed.
- The section has the version and date, a short bold theme, a link comparing it with the last release, and each commit's subject word for word, linked, under Breaking, Features, Fixes or Other.
- A changelog already in another shape, like Keep a Changelog, gets its section in that shape. Entries under Unreleased move into it. Older sections are never reshaped.
- On `go`, the version is whatever the newest heading says after your edits. It commits only the changelog and version files, opens a PR, merges it, tags the merged commit, pushes the tag and publishes a release with the section as its notes.
- If the version's tag already exists, here or on origin, it says so and stops.
- A release stopped partway picks up at its first step not done. Run without `go` while one is under way, it asks whether to continue it.
- A repo with no origin can't be released, and it says so.

## Sketch

```md
## 1.4.0 — 2026-12-01

**Saved searches, and faster checkout**
[v1.3.0...v1.4.0](<compare link>)

### Features

- feat(ABC-123): Add saved searches ([1a2b3c4](<commit link>))
```

## Decisions

- **Two passes, with your edit between**: Why: nothing ships until you say so, and the changelog is yours to edit first.
- **A script works out the version**: Why: git and version logic written as prose was easy to get wrong.
- **Commit subjects word for word**: Why: reworded lines sometimes lost their `feat!:` or `fix:` prefix.
- **The release commit always lands as `chore(release): v<version>`**: merged with a merge commit, or squashed where the repo allows only that. Why: the next release skips commits by that subject, and under any other it would list this one.
- **The tag goes on the merged commit, once it's on origin's default branch**: Why: tagging a commit that wasn't there locally once failed a release.
- **The tag is looked for on origin too**: Why: one pushed from another clone would otherwise turn up only after the release PR merged.
- **Pre-release tags don't count as the last release**: Why: one like `v1.3.0-rc.1` made the next release skip 1.3.0.

## Out of scope

- Releases from maintenance branches, backports and hotfixes.
- Deploying, or watching a deploy after the release.
