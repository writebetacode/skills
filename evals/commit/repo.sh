#!/bin/sh
# A repo on a ticket branch with one staged change and nothing else.
set -e
git init -q -b main .
git config user.name "Eval User"
git config user.email "eval@example.com"
printf 'def login(user, pw):\n    return check(user, pw)\n' > auth.py
git add auth.py
git commit -qm "feat: Add login"
git switch -q -c feat/abc-123-login-lockout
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
