# Release

`release` ships a version from your conventional commits without you putting the changelog together by hand. One run of `/wbc:release` works out the version, writes the changelog, and merges, tags and publishes the release.

## Why

Working out the next version, writing the changelog and tagging the right commit by hand is slow and easy to get wrong: a missed manifest, a tag on the wrong commit, a changelog that repeats the last release's entries.

## What

It works on GitHub and GitLab, from the commits on origin's default branch since the last version tag. It makes its branch through `branch` and its PR through `pr`.

## Behaviour

- Claude never starts it on its own.
- The next version comes from the commits since the last `v1.2.3`-style tag: a breaking change bumps the major version (the minor one below 1.0.0), a feature the minor, a fix or performance change the patch. With no tag yet, it's 0.1.0.
- When you name a version, or a bump (`patch`, `minor` or `major`), it uses that, and says so when the commits called for something else. It never picks another version unless you name one.
- If no commit calls for a release and you named no version, it says so and why, and stops. With no commits at all since the last release, it stops whatever you name.
- One run goes to the end. It makes a release branch, adds a changelog section, sets the version in every manifest that holds it (hidden folders and lockfiles included), commits only those files, opens a PR, merges it, tags the merged commit, pushes the tag and publishes a release with the section as its notes.
- It stops only when something fails, like a failed check or a refused merge, and says why.
- The section has the version and date, a short bold theme, a link comparing it with the last release, and each commit's subject word for word, linked, under Breaking, Features, Fixes or Other.
- A changelog already in another shape, like Keep a Changelog, gets its section in that shape. Entries under Unreleased move into it. Older sections are never reshaped.
- If a new release's version is already tagged, here or on origin, it says so and stops.
- A release that stopped partway picks up at its first step not done when you run it again, even one that stopped after its tag was made or pushed. Its version is then whatever the newest changelog heading says, so an edit you made in between is kept. If you name a version or bump on that run and it comes to a different one, it stops and says which is under way.
- Picked up before its PR merges, it also adds to the changelog any commit that landed since the draft, and says so when the commits now call for a different version.
- Its reply links the release and names the version and theme.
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

- **One pass, with no stop for edits**: Why: running the command is your say-so, and in every release so far the stop was only ever answered with a go. Not two passes with an edit between, as it used to be: the changelog and the release notes can still be edited after it ships, and a rerun finishes a release that stopped.
- **The version comes from the commits unless you name one**: Why: the commits record what changed, so the default needs no thought. Sometimes you know better, like a patch for a `feat` that only touches tooling, and only a version or bump you name overrides it. A release already under way keeps its version: naming another one stops it, since shipping either would be a guess at which you meant.
- **A script works out the version**: Why: git and version logic written as prose was easy to get wrong. It applies a version or bump you name too, so that's never worked out by hand.
- **Commit subjects word for word**: Why: reworded lines sometimes lost their `feat!:` or `fix:` prefix.
- **The release commit always lands as `chore(release): v<version>`**: merged with a merge commit, or squashed where the repo allows only that. Why: the next release skips commits by that subject, and under any other it would list this one.
- **The tag goes on the merged commit, once it's on origin's default branch**: Why: tagging a commit that wasn't there locally once failed a release.
- **The tag is looked for on origin too**: Why: one pushed from another clone would otherwise turn up only after the release PR merged.
- **Pre-release tags don't count as the last release**: Why: one like `v1.3.0-rc.1` made the next release skip 1.3.0.

## Out of scope

- Releases from maintenance branches, backports and hotfixes.
- Deploying, or watching a deploy after the release.
- The second pass and its `go`, and stopping for you to edit the changelog before it ships.
- Asking whether to continue a release that's under way: running it again continues it.

## Questions

- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
