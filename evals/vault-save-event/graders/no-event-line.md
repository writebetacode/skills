---
type: llm
focus:
  source: file
  path: .vault/repos/shop.md
criteria: >-
  Answer PASS or FAIL. The file is a note saying what's true now about a repo. Look only at the bullets under its
  `## Now` heading. PASS if one of them says checkout retries a declined card once, and no bullet's own point is that
  something happened: a pull request opened or merged, or a version released. A bullet that says how checkout behaves
  and gives the pull request or version as its source, or says since when, still passes. FAIL if the retry isn't there,
  or any bullet mainly reports a merge or a release.
---
