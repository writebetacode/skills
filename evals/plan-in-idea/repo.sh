#!/bin/sh
# A tiny game repo on GitHub, and a vault holding the idea the game came from, with the user's own doc beside it.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/lantern-game.git
eval_worktrees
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

    def test_out_after_ten_turns(self):
        self.assertFalse(gives_light(10))


if __name__ == "__main__":
    unittest.main()
PY
cat > docs/specs/light.md <<'MD'
# Light

Light is what lets a player see the room they're in. A lantern burns for 10 turns once lit, then goes out for good, so
every room explored is a choice about how far to go before turning back.
MD
printf '# lantern-game\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add the lantern"
eval_push
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
mkdir -p .vault/ideas/lantern
cat > .vault/ideas/lantern/lantern.md <<'MD'
---
type: idea
status: building
created: 2026-11-02
updated: 2026-11-02
---

A small dungeon game where your lantern is the clock.

## Files

- [rooms.md](rooms.md)

## My notes
MD
printf '# Rooms\n\nTen rooms on the first floor, the exit always in the last one.\n' > .vault/ideas/lantern/rooms.md
