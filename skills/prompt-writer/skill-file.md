Skill = `<name>/SKILL.md`: YAML frontmatter + body.

- `description` (always in context; drives triggering): use case first; one trigger per distinct case; ≤1,024 chars, Anthropic's limit; when-to-use only here.
- Invokers: default Claude + user. Claude/skills only → `user-invocable: false`, description ending "Use only when another skill calls for it." User only → `disable-model-invocation: true` (no skill or agent can call or preload it).
- Body: inline what every path needs; branch-only material → sibling files behind a when-to-read pointer, named anything other than `SKILL.md` (case-insensitive). With sibling files, a line telling the model to read again, after a compaction, each file its current step names: only the start of `SKILL.md` comes back by itself.
- Mechanical steps and hard preconditions (lookups, parsing, a check a later step needs) → a script beside it that prints what to do when it fails; the body says only when to run it.
- Optional, only if needed: `effort` (rest of turn, a calling skill's included, so never on a skill other skills call; with `context: fork` + `agent`, the forked subagent's), `allowed-tools`/`disallowed-tools`, `paths` (glob auto-load), `arguments`, substitutions `$ARGUMENTS`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_EFFORT}`. Skip `argument-hint`.
