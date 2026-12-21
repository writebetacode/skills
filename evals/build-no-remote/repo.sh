#!/bin/sh
# A tiny game repo with no remote, checked out on a plan's finished and reviewed branch; the plan sits in the folder of
# the idea it came from.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > lantern.py <<'PY'
BURNS_FOR = 10


def gives_light(turn):
    """Whether a lantern lit on turn 0 still gives light on `turn`."""
    return turn < BURNS_FOR
PY
mkdir -p tests docs/specs
: > tests/__init__.py
cat > tests/test_lantern.py <<'PY'
import unittest

from lantern import gives_light


class LanternTest(unittest.TestCase):
    def test_lit_on_the_last_turn(self):
        self.assertTrue(gives_light(9))
PY
printf '# Light\n\nA lantern burns for 10 turns once lit, so every room is a choice about how far to go.\n' > docs/specs/light.md
printf '# lantern-game\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add the lantern"
base=$(git rev-parse HEAD)
git switch -qc feat/brighter-lantern
sed -i.bak 's/^BURNS_FOR = 10/BURNS_FOR = 12/' lantern.py
sed -i.bak 's/gives_light(9)/gives_light(11)/' tests/test_lantern.py
sed -i.bak 's/for 10 turns/for 12 turns/' docs/specs/light.md
rm lantern.py.bak tests/test_lantern.py.bak docs/specs/light.md.bak
git commit -qam "feat: Burn the lantern for 12 turns"
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .git/info/exclude
p=.vault/ideas/lantern/brighter-lantern
mkdir -p "$p/specs" "$p/tickets" "$p/tasks"
printf -- '---\ntype: idea\nstatus: building\ncreated: 2026-11-02\nupdated: 2026-11-02\n---\n\nA small dungeon game where your lantern is the clock.\n\n## Files\n\n## My notes\n' > .vault/ideas/lantern/lantern.md
printf -- '---\ntype: plan\nstatus: active\nrepos: []\ntickets: []\nabout:\n  - "[[lantern]]"\nday: []\ncreated: 2026-11-03\nupdated: 2026-11-03\n---\n\n## Files\n\n## Branches\n\n- `feat/brighter-lantern`\n\n## My notes\n' > "$p/brighter-lantern.md"
printf '# Request\n\nA lit lantern burns for 12 turns instead of 10. Agreed 2026-11-03.\n' > "$p/request.md"
printf 'ticket: none\nspec: approved 2026-11-03: light %s@%s docs/specs/light.md\n\n## MRs\n\n- 01-brighter-lantern: committed\n' "$(basename "$PWD")" "$base" > "$p/status.md"
cp docs/specs/light.md "$p/specs/light.md"
printf '# feat: Burn the lantern for 12 turns\n\n## Description\n\nA lit lantern lasts two turns longer.\n\n## Why\n\nPlayers ran out of light one room before the exit.\n\n## Acceptance criteria\n\n- [x] On turn 11 the lantern still gives light\n' > "$p/tickets/01-brighter-lantern.md"
printf '# 01: feat: Burn the lantern for 12 turns\n\nrepo: %s %s\nbranch: feat/brighter-lantern\nbase: main\nwith: none\n\n## 1. Burn for 12 turns\n\n- [x] On turn 11 the lantern still gives light\n' "$(basename "$PWD")" "$PWD" > "$p/tasks/01-brighter-lantern.md"
