Redact secrets and personal data in all you write.

1. Use Related repos, Debug tools and `## Tools` in `~/.claude/CLAUDE.md`; read the vault note a tool's line names before using it.
2. Reproduce. A new folder: the one `<this skill's base directory>/../../bin/vault-note.sh new research <2–4 kebab-case words>` makes for its note (exit 3: taken → another name; 2 → stop). In its `research/path.md`, walk the failing path, input → symptom, a line per step citing `path:line`, else `assumed`. Rule each possible cause in or out, assumed steps first, in `research/<lead>.md`, cited.
3. Proof: the repro fails, then passes with only the cause patched out; no proof → not the cause. Say where it lives: its commit, or uncommitted work. Can't reproduce → confidence ≤ medium.
4. Ask the user (`same-page`) only what nothing you can reach answers.
5. A fresh `wbc:debug-checker` subagent at medium effort, never a fork (one that saw your reasoning reads the evidence as you did), given only paths (problem, cause with proof, `research/`, repo), sets the confidence within step 3's cap. Check the gaps you can, rerunning it once if the evidence changed; the rest → Not checked. Rejected → next cause, or none holds.
6. Keep the repro and proof in `research/`.
7. `findings.md`; Timeline and Impact for incidents only, other empty sections "None.":

   ```
   # <the problem, one line>

   ## Problem

   <how to reproduce it, or why you couldn't>

   ## Timeline

   - <time>: <event> [citation]

   ## Impact

   <who or what, how badly, how long>

   ## What we checked

   - <step>: <result> [citation]

   ## What it means

   <how the evidence fits>

   ## Likely cause

   <cause> [citation]. Proof: <experiment, before/after | none: why>. Confidence: <high | medium | low>: <the checker's verdict, why>. A starting point, not a verdict.

   ## Ruled out

   - <cause>: <why> [citation]

   ## Ways to fix

   1. <fix>: <trade-off>
   2. <fix>: <trade-off>

   Recommended: <N>, <why>.

   ## Not checked

   - <what>: <why>
   ```

   Its folder's note gives the problem and likely cause in two sentences, for someone who saw none of this; it and the hubs carry the cause's confidence.
8. Reply: the findings path; the likely cause and confidence in 1–2 sentences. Unless `plan` called, suggest `/wbc:build <findings path>` if the fix fits one PR with nothing left to decide, else `/wbc:plan <findings path>`.
