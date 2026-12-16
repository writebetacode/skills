Find why it's broken; never fix it. Outside the repo (services, databases, tickets, shared branches) read only; never the user's checkout; never create branches. Redact secrets and personal data in everything you write.

1. Reach: the vault's hubs, Related repos and Debug tools (SKILL.md), `## Tools` in `~/.claude/CLAUDE.md` (a line in either pointing at a hub → look that hub up first), git history (`log -S`, `blame`), connected tools, the web.
2. Reproduce, with every experiment (logging, failing test, repro script) in `git worktree add --detach ${TMPDIR:-/tmp}/research-<name> HEAD` (needs uncommitted work → apply `git diff HEAD`, copy untracked files). Walk the failing path, input → symptom, in the folder's `research/path.md`: a line per step citing the `path:line` you read, else `assumed`. List possible causes, assumed steps first; rule each in or out, each lead in `research/<lead>.md`: what you checked, what it showed, citations. Independent leads too big to read yourself → parallel read-only subagents (`Explore` in Claude Code) on the smallest model available, at low effort, each briefed: problem, lead, where to start, "change nothing", the lead file's form. They locate; read what each cites before ruling on its lead.
3. Proof: in the worktree the repro fails, then passes with only the cause patched out; no proof → not the cause. Can't reproduce → confidence ≤ medium.
4. Ask the user only what nothing you can reach answers: via `same-page`, saying what you tried.
5. Checker: a fresh subagent using `wbc:debug-checker`, at medium effort (never a fork or another agent: one that saw your reasoning reads the evidence as you did), given only paths: problem, claimed cause with proof (temp files), `research/`, repo. Its verdict sets the confidence, within step 3's cap. Gaps you can check → check them; rerun it once, only if they changed the evidence; gaps you can't → Not checked. Rejected → test the next cause, or say none holds.
6. Clean up: repro, failing test, proof → `research/`; `git worktree remove --force` only the worktrees you made; stop each process you started.
7. `findings.md`, for someone who saw none of this; Timeline and Impact for incidents only, other empty sections "None.":

   ```
   # <the problem, one line>

   ## Problem

   <restated; how to reproduce it, or why you couldn't>

   ## Timeline

   - <time>: <what happened> [citation]

   ## Impact

   <who or what it hit, how badly, for how long>

   ## What we checked

   - <step>: <what it showed> [citation]

   ## What it means

   <how the evidence fits together>

   ## Likely cause

   <cause> [citation]. Proof: <the experiment and its before/after | none: why>. Confidence: <high | medium | low>: <the checker's verdict and why>. A starting point, not a verdict.

   ## Ruled out

   - <cause>: <why> [citation]

   ## Ways to fix

   1. <fix>: <trade-off>
   2. <fix>: <trade-off>

   Recommended: <N>, <why>.

   ## Not checked

   - <what>: <why>
   ```

   With a vault, save the folder first: its note `<name>.md` gives the problem and likely cause in two sentences and links `findings.md`, and the hubs it's about gain the cause with its confidence.
8. Reply: the findings path; the likely cause and confidence in 1–2 sentences. Called by `plan` → that's all; by `build` → only the path, and it carries on landing. Else: the fix fits one PR with no open design choices → suggest `/wbc:build <findings path>`; else `/wbc:plan <findings path>`.

## A failing CI test from build

Handed the test, the CI job and its log, the PR's number and branch, its head and base commits, and other PRs' findings for it: the problem is exact, so no `same-page`; the folder is `<the test's name in kebab case>-pr-<number>`. Other PRs' findings are leads to rule in or out, never the answer: a test can fail on another PR for another reason. Reproduce in step 2's worktree, at the head commit:

1. The test alone, up to 50 runs, stopping at the first failure. Never fails → the whole suite in CI's order, up to 5 runs.
2. It failed → before patching or logging anything, rerun the same way at the PR's base commit (`git -C <worktree> checkout --detach <it>`), then check the head out again, so the findings say whether the PR's change causes it.
3. Flaky (fails intermittently) → prove the cause as usual, the patched code passing the same way the failure reproduced (50 runs alone, or the 5 suite runs). Never fails → investigate what differs between CI and this machine (versions, settings, services, data) as an ordinary bug. Still no repro → the findings say so, confidence ≤ medium.
