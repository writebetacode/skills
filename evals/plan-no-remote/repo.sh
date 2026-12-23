#!/bin/sh
# A tiny game repo that lives only on this machine: no remote. The gate is 17 turns away, so every turn the
# request names can be reached, and only with the flask.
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

ROOMS = ["hall", "well", "crypt", *(f"passage {n}" for n in range(1, 15)), "gate"]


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
    def test_a_step_is_a_room_and_a_turn(self):
        g = Game()
        self.assertTrue(g.step())
        self.assertEqual((g.room, g.turn), (1, 1))


if __name__ == "__main__":
    unittest.main()
PY
cat > play.py <<'PY'
from game import ROOMS, Game


def play(lines, say=print):
    """Play by typed commands, one a line: `go` walks on a room, `quit` stops."""
    game = Game()
    for line in lines:
        if line.strip() == "quit":
            return
        if line.strip() == "go":
            say(f"You're in the {ROOMS[game.room]}." if game.step() else "You can't go on.")
        else:
            say("Say go or quit.")


if __name__ == "__main__":
    import sys

    play(sys.stdin)
PY
printf '# lantern-game\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add the lantern and the walk to the gate"
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
