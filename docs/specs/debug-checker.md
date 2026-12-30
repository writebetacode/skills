# Debug checker

The debug checker is a fresh agent that tries to break a claimed bug cause before anyone builds a fix on it. Only `research` calls it, while chasing a bug, once it has a cause it believes. It gets the problem, the claimed cause with its proof, the investigation's evidence notes and the repo, all as paths, and none of the reasoning or conversation behind them. It reads; it never edits or runs anything.

## Why it exists

Whoever found a cause has already read the evidence as fitting it. That's how investigating goes: you form a story, then look for what supports it. A story that fits isn't a proven cause, and a fix built on the wrong cause leaves the bug in place while everyone believes it's gone. A second look from someone who saw none of that reasoning catches a cause that only fits, so findings aren't one investigator's story.

## What it does

It reads the evidence fresh and asks:

- Does every cited piece of evidence exist and say what the notes claim?
- What other causes does the evidence fit as well, including ones the investigation already ruled out?
- Does this cause explain every symptom, including when and where the failure happens?
- What's behind the steps of the failing path the investigation only assumed? Another cause can hide in a step nobody read, and a path nobody walked at all is a gap.
- Was it proven, with the repro failing, then passing with only this cause patched out? Without that, its confidence is medium at most, however well the story fits.

It replies with a verdict (confirmed, weakened or rejected), a confidence (high, medium or low), a few sentences on why, and its gaps: the checks that would settle what's left, or none.

## Choices behind it

It's a separate agent in a fresh context, given only paths and never a copy of `research`'s session. One that saw the investigation reads the evidence the same way, which is exactly what it's there to avoid.

It's a plain subagent told to follow a file of `research`'s, not an agent of the plugin's own, so nothing but its instructions keeps it to reading.

Only `research` calls it, because `research` is where bugs are chased. Debugging used to live inside `plan`, and when it moved out, the checker moved with it.

It judges and doesn't experiment. It names the checks that would settle a gap, and `research`, which holds the repro, runs them. Its verdict sets the findings' confidence, within the cap `research` already puts on a cause it couldn't reproduce. `research` asks it again at most once, and only when checking its gaps changed the evidence, since a second look at the same evidence would say the same thing. A cause it rejects sends `research` on to the next one, or the findings say none holds.

## What it promises

It never changes anything. An unproven cause never gets past it above medium confidence. And every verdict names the checks that would settle whatever it leaves open.

## What it leaves out

It doesn't find causes, reproduce bugs or fix them: it only judges a cause someone else claims. Nothing but `research` uses it.
