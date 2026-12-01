# Branch

`branch` starts new work on a branch cut from the latest default branch, with a name your team can read at a glance. You can run it yourself, and `build` and `release` make their branches through it.

## Why

Work cut from a stale local default branch starts behind and conflicts later. Branch names made up by hand drift apart, so nobody can tell from a name what a branch is for.

## Behaviour

- The new branch starts from origin's default branch, fetched first, whatever your local copy holds. It never assumes the default is `main`.
- A caller can name another branch to stack on. It uses your local copy if there is one, else origin's.
- In a repo with no origin, it works from local branches.
- A name you give is used as is. Otherwise the name is `<type>/<ticket>-<short-name>` in lowercase: the type from the request, like `feat` or `fix`, the ticket only when the request names one, and a short name of two to four words.
- If the name is taken, here or on origin, it stops and asks what to do.
- Uncommitted changes come along to the new branch. If they conflict, it says so and stops. It never stashes or discards them.
- The new branch doesn't track its base.

## Sketch

```text
feat/abc-123-login-lockout
fix/142-null-cart-total
docs/eval-guide
```

## Decisions

- **Origin's default branch, fetched, even when the caller names it**: Why: tasks used to start on a stale local default branch. The default's name is read from origin each time, since a repo that was pushed, not cloned, has no record of it.

## Out of scope

- Pushing the branch or opening its pull request, which is `pr`'s.
