---
name: release
description: Cut a semver release from conventional commits in one run, from the changelog and version files through the PR, merge and tag to the published release. Name a version or a bump (`patch`, `minor`, `major`) to override the one the commits call for.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

One run, start to published release: running it is the user's go. Stop only when a step fails; say why. `wbc`: `${CLAUDE_PLUGIN_ROOT}/bin/wbc`; exit 1 → its words; stop.

1. `wbc release next`, plus the version or bump the user named (`patch`, `minor`, `major`), if any; never choose one yourself. It prints the version and each commit to release. `your choice: the commits call for …` → pass it on in the reply. A release it says is under way is the user's to finish.
2. `wbc release draft <version> '<theme>'`, a few words from those subjects: it cuts the branch, writes the changelog's section and sets every version file.
3. Do what it prints, its last command included, which commits, opens the PR, waits for its checks, merges, tags and publishes. The repo has a PR template → that filled in, in a temp file outside the repo, as `--body-file <file>` in place of each `--change`.

Reply: the release's URL, the version and its theme.
