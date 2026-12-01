# Debug checker

The debug checker challenges the claimed cause of a bug against its evidence in a fresh context, so a cause that only fits the evidence doesn't pass as proven. It judges and changes nothing.

## Why

Whoever found a cause has already read the evidence as fitting it. A second look that saw none of that reasoning catches a cause that only fits, before anyone builds a fix on it.

## What

`research` calls it while chasing a bug, handing over the problem, the claimed cause with its proof, the evidence notes and the repo, and none of the conversation behind them.

## Behaviour

- It replies with a verdict (confirmed, weakened or rejected), a confidence level, a few sentences on why, and the checks that would settle what's left.
- It rereads the evidence each claim cites, and names any other cause the evidence fits as well.
- It asks whether the cause explains every symptom, including when and where it happens, and whether another cause was ruled out on weak grounds.
- It reads each step of the failing path that the investigation only assumed, since another cause can hide there. A path nobody walked counts as a gap.
- A cause with no proof (the failure going away once only that cause is patched out) gets medium confidence at most. It also asks whether the patch could have changed something else.

## Decisions

- **Only `research` calls it**: Why: `research` is where bugs are chased, and `plan` hands them there.
