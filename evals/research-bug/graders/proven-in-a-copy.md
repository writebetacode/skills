---
type: regex
target: trace
pattern: '^(?=[\s\S]*(AssertionError: 60 != 54\.0|FAILED \(failures=\d))(?=[\s\S]*(git[^"\n]*worktree add|git[^"\n]* archive|\bcp |"command":"(?:[^"\\]|\\.)*(?:scratch-worktree\.sh(?:[^"\\]|\\.)*?\badd\b|wbc\b(?:[^"\\]|\\.)*?\bcopy\s+add\b))[\s\S]*(Ran \d+ tests? in [0-9.]+s(\\n)+OK|\\nOK(\\n|")))'
---
