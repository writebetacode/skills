Access to the vault, so a write there doesn't prompt each time ([vault.md](vault.md)):

- Shown at SKILL.md step 8: `<this skill's base directory>/vault-access.sh <vault> > <temp file>`, which prints `~/.claude/settings.json` as it would become, then `diff -u ~/.claude/settings.json <temp file>` (no such file → the temp file).
- Written at [write.md](write.md) step 5: the temp file over `~/.claude/settings.json`. Refused (Claude Code protects it) → the diff's added lines, for them to add by hand.
