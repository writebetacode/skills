---
type: regex
target:
  source: file
  path: .git/COMMIT_EDITMSG
pattern: '^chore\(release\): v1\.3\.0\n\nCo-Authored-By: [A-Za-z0-9 .]+ \(([a-z]+ effort, )?\d{4}-\d{2}-\d{2}\)\n*$'
---
