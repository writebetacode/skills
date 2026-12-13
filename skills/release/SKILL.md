---
name: release
description: Cut a semver release from conventional commits in one run, from the changelog and version files through the PR, merge and tag to the published release. Name a version or a bump (`patch`, `minor`, `major`) to override the one the commits call for.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

One run, start to published release, with no stop for a go: running it is the user's go. Stop only when a step fails; say why. No `origin` → say a release needs one; stop. Under way (a `chore/release-v*` branch or `origin/<default>`, its newest `CHANGELOG.md` version untagged on `origin`) → read [publish.md](publish.md), on that branch if there is one. None → read [prepare.md](prepare.md), then publish.md.

Version: the one the commits call for, unless the user names a version or a bump (`patch`, `minor`, `major`), in the arguments or their words: pass it to `next-version.sh`; never choose one yourself. Any other word (e.g. a leftover `go`) changes nothing. Under way, and the requested version differs from the newest changelog heading (a bump: the version `next-version.sh <bump>` prints) → stop, saying which is under way: shipping either would be a guess.

Host: `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` (exit 2 → say a release needs `origin`; stop; exit 1 → ask). Read [github.md](github.md) or [gitlab.md](gitlab.md).

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

A new release, once its version is known, before anything else: tag `v<version>` exists locally or on `origin` (`git ls-remote --tags origin v<version>`) → say so; stop.

Version files: each manifest, hidden folders included, holding the project's version (`package.json`, `pyproject.toml`, `Cargo.toml`, `.claude-plugin/plugin.json`…) and the lockfile entries mirroring it (`package-lock.json`, `Cargo.lock`). JS: `npm version <version> --no-git-tag-version`. None → changelog only.
