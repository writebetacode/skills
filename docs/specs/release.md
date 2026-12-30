# Release

`release` ships a version of a project from its conventional commits, without you putting the changelog together by hand. One run of `/wbc:release` works out the next version, writes its changelog section, sets the version in the project's files, then opens, merges, tags and publishes the release on GitHub. It reads the history `commit` writes: the commit types and breaking marks are what decide the version.

Releasing is your call, so only you start it. Claude never runs it on its own.

## Why it exists

Working out the next version, writing the changelog and tagging the right commit by hand is slow, and each step is easy to get wrong: a manifest missed, a tag on the wrong commit, a changelog that repeats the last release.

## One run, on your say-so

Running the command is your go, so it runs from start to published release with no stop for edits, and stops only when a step fails, saying why. It used to stop after drafting the changelog so you could edit it, but that stop was only ever answered with a go. The changelog and the release notes can still be edited after it ships.

## The version

The version comes from the commits since the last release tag. A breaking change bumps the major version (the minor, while still below 1.0.0), a feature the minor, and a fix or performance change the patch. With no tag yet, it's 0.1.0. The commits record what changed, so the default needs no thought.

Sometimes you know better, like a patch for a feature that only touches tooling. A version or a bump (`patch`, `minor` or `major`) you name wins, and it tells you when the commits called for something else. It never picks a version itself, and any other word you add, like a leftover `go`, changes nothing.

The version is worked out mechanically, never by the model's judgment, since version logic written as prose was easy to get wrong. When no commit calls for a release and you named no version, it says so, with why, and stops. With no commits at all since the last release, it stops whatever you name.

Pre-release tags like `v1.3.0-rc.1` or `v1.3.0rc1` don't count as the last release, nor does any other that isn't three plain numbers: one made the next release skip 1.3.0. A repo that tags without the `v` is read the same way, and its next tag goes without one too. Where releases have the `v`, a tag without it doesn't count: a `2026.12.01` there is a deploy's.

The commits come from the remote's default branch, fetched with its tags, not from your local copy, so the changelog lists the same commits the release ships.

## The changelog

Each release gets a section at the top of the changelog. It holds the version and date, a short bold theme, a link comparing it with the last release (or to its commits, for a first release), and each commit's subject, linked to the commit, under Breaking, Features, Fixes or Other. Merges and earlier release commits are left out.

Subjects go in word for word, because reworded lines lost their `feat!:` or `fix:` prefix. The changelog is linted once written, so a repo that lints its Markdown needs no fix-up after each release. Changelogs in other shapes, like Keep a Changelog with its Unreleased section, aren't supported, since nothing released this way used one.

The version is set in every manifest that holds it, hidden folders included, and in the lockfile entries that mirror it, a workspace's one lockfile at its root included. A need one of its packages has of another moves too. One that's met by a copy from the registry stays, a package's own last release that it builds itself with included, since the new version isn't there to install yet. A plain listing once missed the plugin's hidden manifest, and that release kept the old version. A project with no version file gets only the changelog. A manifest holding a version other than the last release's stops the release before anything is written, since that version was set by hand or by another tool, and overwriting it would hide whichever was right.

Setting a version never runs the project's own scripts. A package manager runs them when it's asked to change a version, and one of them may push or publish, long before the release is merged.

## Committing, merging and tagging

The release commit holds only the changelog and the version files, under the subject `chore(release): v<version>` with no bullets. It's made the way `commit`'s are, so it carries the same credit line as every other commit.

Its PR is merged with a merge commit, or squashed where the repo allows only that. Either way the release commit lands under that subject, because the next release skips commits by it, and only by the whole of it, so a breaking `chore(release)!` of your own still counts; under any other subject, the next changelog would list this release under Other.

The tag, annotated, goes on the merged commit, and only once that commit is on the remote's default branch: tagging a commit that wasn't there locally once failed a release. It and the release's branch are each pushed alone, even with git set to send your other tags along: those are yours to publish. The published release takes the new changelog section as its notes, and a section that's missing or empty stops it: pulling the notes out by hand once published a release with none, after a `sed` that macOS rejects left the file empty. The reply gives the release's link, the version and its theme.

## What stops a run

A version that's already tagged, here or on the remote, stops a new release as soon as the version is known, before anything is made. A taken tag used to fail the release only after the merge, and one pushed from another clone turned up only after the release PR had merged.

A release still under way stops a new run too: a release branch still there, or a changelog version on the default branch with no tag yet. It says what's under way and leaves finishing it to you, and a step that fails partway names the commands still to run. Starting over on top of a stopped release could repeat its changelog. It used to pick a stopped release back up, but no release has ever stopped partway, and resuming took a path through every step. It can come back if releases start stopping.

A repo with no `origin` remote can't be released, and neither can one on GitLab. Everything released this way lives on GitHub, and GitLab releases can come back if that changes.

Everything in a release that comes out the same every time is done by `wbc`, in three commands: one works out the version, one drafts the changelog and version files on a branch, and one ships it, from the commit to the published release. The model writes what needs judgment: the theme, the list of changes in the release's PR, and any other line in the project that states its version. A step done by hand comes out a little differently on each run and each model, and the hand-built ones are where releases went wrong: a missed version file, a reworded subject, empty notes.

Shipping used to go through `commit` and `pr`, a step at a time. Every release loaded both skills to do the same few things in the same order, with nothing to decide between them. A draft that's refused leaves nothing behind, so it can be run again.

## What it leaves out

- Releases from maintenance branches, backports and hotfixes. There's been no need yet.
- Deploying, or watching a deploy and offering a rollback. You don't want it.
- A stop to edit the changelog before it ships.
- Resuming a stopped release, releasing on GitLab, and changelogs in other shapes.
