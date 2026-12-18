Redact secrets and personal data in all you write.

1. Reproduce. A new folder: the one `<this skill's base directory>/../../bin/vault-note.sh new research <2–4 kebab-case words>` makes for its note (exit 3: taken → another name; 2 → stop). In its `research/path.md`, walk the failing path, input → symptom, a line per step citing `path:line`, else `assumed`. Rule each possible cause in or out, assumed steps first, in `research/<lead>.md`, cited.
2. Proof: the repro fails, then passes with only the cause patched out; no proof → not the cause. Where it lives, from `git status`, then `git log` on its lines: its commit, or uncommitted work. Can't reproduce → confidence ≤ medium.
3. Ask the user (`same-page`) only what nothing you can reach answers.
4. A fresh `wbc:debug-checker` subagent at medium effort, in the foreground, never a fork (one that saw your reasoning reads the evidence as you did), given only paths (problem, cause with proof, `research/`, repo), sets the confidence within step 2's cap. Check the gaps you can, rerunning it once if the evidence changed; the rest → Not checked. Rejected → next cause, or none holds.
5. Keep the repro and proof in `research/`.
6. `findings.md`; Timeline and Impact for incidents only, other empty sections "None.":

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

   <cause> [citation], in <its commit | uncommitted work>. Proof: <experiment, before/after | none: why>. Confidence: <high | medium | low>: <the checker's verdict, why>. A starting point, not a verdict.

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
7. Reply: the findings path; the likely cause, where it lives and confidence in 1–2 sentences. Called by `plan` → its next step in the same turn; else suggest `/wbc:build <findings path>` if the fix fits one PR with nothing left to decide, else `/wbc:plan <findings path>`.
