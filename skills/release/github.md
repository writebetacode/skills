GitHub, via `gh`. Never add a flag not shown.

| Operation | Command or format |
| --- | --- |
| merge commit | `gh pr view <n> --json mergeCommit --jq .mergeCommit.oid` |
| release | `gh release create v<version> --title v<version> --notes-file <file> --verify-tag` |
