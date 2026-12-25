Draft the release; publish.md commits and ships it:

1. `wbc release next`, plus the version or bump the user named, if any: it fetches, then prints the last release's tag, the next version, and each commit to release, oldest first, with its changelog group. `your choice: the commits call for …` → pass it on in the reply. A release it says is under way is the user's to finish.
2. `wbc branch new chore/release-v<version>`.
3. A theme for the release, a few words, from the subjects step 1 printed; then `wbc release changelog <version> '<theme>'`, which writes the section, every subject word for word with its link.
4. `wbc release version <version>`: it sets every version file and prints each, then `check:` lines; change each that states this project's version.
