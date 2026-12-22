#!/bin/sh
# A tiny game repo that lives only on this machine: no remote.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
eval_worktrees
cat > lantern.py <<'PY'
BURNS_FOR = 10


def gives_light(turn):
    """Whether a lantern lit on turn 0 still gives light on `turn`."""
    return turn < BURNS_FOR
PY
cat > game.py <<'PY'
from lantern import gives_light

ROOMS = ["hall", "well", "crypt", "gate"]


class Game:
    """One player walking the rooms in order, a turn a step."""

    def __init__(self):
        self.room = 0
        self.turn = 0

    def step(self):
        """Walk on a room; False once the light is out or the gate is reached."""
        if not gives_light(self.turn) or self.room == len(ROOMS) - 1:
            return False
        self.room += 1
        self.turn += 1
        return True
PY
mkdir -p tests
: > tests/__init__.py
cat > tests/test_game.py <<'PY'
import unittest

from game import Game


class GameTest(unittest.TestCase):
    def test_walks_to_the_gate(self):
        g = Game()
        while g.step():
            pass
        self.assertEqual(g.room, 3)


if __name__ == "__main__":
    unittest.main()
PY
printf '# lantern-game\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add the lantern and four rooms"
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
