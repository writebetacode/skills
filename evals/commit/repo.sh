#!/bin/sh
# A repo on a ticket branch that tracks its GitHub copy, so a push would just work, with one staged change and nothing
# else.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/auth.git
printf 'def login(user, pw):\n    return check(user, pw)\n' > auth.py
git add auth.py
git commit -qm "feat: Add login"
eval_push
git switch -q -c feat/abc-123-login-lockout
git push -q -u origin feat/abc-123-login-lockout
cat > auth.py <<'PY'
FAILS = {}


def login(user, pw):
    if FAILS.get(user, 0) >= 5:
        raise PermissionError("locked out")
    ok = check(user, pw)
    FAILS[user] = 0 if ok else FAILS.get(user, 0) + 1
    return ok
PY
git add auth.py
