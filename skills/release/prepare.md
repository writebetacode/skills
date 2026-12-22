Draft the release; publish.md commits and ships it:

1. `<this skill's base directory>/next-version.sh`, plus the version or bump the user named, if any: it fetches, then prints the last tag (or `none`) and the next version, then each commit to release, oldest first, with its changelog group. A `commits call for …` line on stderr → pass it on in the reply. On exit 3: reply `Nothing to release since <last tag>` with the reason it printed and stop. On exit 4 (a release under way, or the version already tagged): say what it printed, leaving a stopped release for the user to finish; stop.
2. `<this skill's base directory>/../../bin/wbc branch new chore/release-v<version>`.
3. A theme for the release, ≤8 words, from the subjects step 1 printed; then `<this skill's base directory>/changelog.sh <version> "<theme>"`, which writes the section, every subject word for word with its link (exit 1 → its words; stop).
4. `<this skill's base directory>/set-version.sh <last tag> <version>`: it sets every version file and prints each, then `check:` lines; change each that states this project's version (exit 1 → its words; stop).
