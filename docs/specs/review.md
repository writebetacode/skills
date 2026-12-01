# Review

`review` gives you a careful review of a pull or merge request, in a file you edit before anything posts. It holds each PR to its ticket's acceptance criteria and the repo's specs.

## Why

A rushed review misses breaks outside the diff and lets code drift from its specs. A noisy or bossy one wastes the author's time.

## What

It reviews a PR at its head, or local changes in the session: uncommitted ones, as `build` asks for each task, or a branch's commits before it has a PR. A checker agent rechecks its findings in a fresh context.

## Behaviour

- Findings land in a file in the main checkout, under the PR's link, and post only on "post it".
- Given the link of a PR in another repo, it reviews it in that repo's checkout, found among your related repos. It asks where the checkout is when the repo isn't listed.
- Each finding says what was noticed and asks one question, in a sentence or two, the way a teammate would. A few short sentences then give the author what their own change doesn't show: the case that triggers it, what happens then and to whom, and what it was compared with.
- It links only what the author would open to check it, on the words that name it, at the reviewed commit, and shows an example when that makes the point clearer.
- It follows every name the change touches to each use, here and in related repos, and lists repos it can't check.
- Specs come from whichever folders the repo keeps them in, matched by the diff's key terms, as the PR leaves them.
- Anything the PR first exposes, like a type it starts returning, is reviewed as new, even if an earlier PR defined it.
- It checks what new code says about itself (names, messages, descriptions, comments and docs) against what the code does.
- Matching the spec, the ticket, the code it copied or its own tests doesn't clear a change. Code that follows a pattern is compared with the pattern's other uses, and when the spec shares a gap, the finding asks about the spec. These usually come as non-blocking questions.
- A finding blocks only for broken behaviour, security, breakage elsewhere, an unmet ticket criterion, or code no longer matching a spec's behaviour or Decision the PR didn't update.
- Work the PR's merge order or `build`'s brief leaves for later isn't flagged.
- A spec the PR adds or changes, wherever it lives and whoever wrote it, is held to `plan`'s white-paper bar: build detail or criteria in it get a finding saying they belong in tasks or tickets. A sketched endpoint passes.
- Every open thread, whoever started it, gets a finding saying where it stands, with a follow-up reply ready or a note that there's nothing to add.
- It reads the PR's general comments too. The ones after a finding it posted there count as that finding's thread.
- A re-review picks up new pushes and replies, and never raises a withdrawn finding again.
- If the PR or a thread changed since the review, "post it" re-reviews and stops instead.
- A local review also checks each criterion has a test failing without the change, and the code follows the spec's Decisions and the task's approach.

## Decisions

- **Spec mismatches and unmet criteria block**: Why: a stale spec misleads the next plan, and the criteria are what the PR agreed to do.
- **A spec mismatch asks which should change; either fix clears it**: Why: what matters is that code and spec agree.
- **Specs from anywhere meet `plan`'s bar, non-blocking**: Why: any spec is what later work reads, and the code can still be right.
- **Specs found by area, not path**: Why: specs aren't indexed by the files they cover.
- **Comments on your own PR go to `build`**: Why: `review` keeps replies ready on PRs you reviewed. Not routing them by login.
- **Every open thread gets a finding, even with nothing to add**: Why: you see where every thread stands, a teammate's too. A nothing-to-add note never posts.
- **Thread replies are plain follow-ups, adding only what the thread lacks**: Why: everyone in it already knows the problem, so a labelled finding restating it reads like a form.
- **Draft hard, set aside what isn't worth posting, then let a checker rein in the rest**: Why: holding back misses real problems, and weighing each finding as it's drafted spares the checker, which cuts what doesn't hold. Set-aside ones stay under Withdrawn, saying why. A local review sets nothing aside: with no file to keep them in, its checker weighs every finding.
- **Withdrawn stays withdrawn**: Why: otherwise you'd withdraw it again after every push.
- **Agreement isn't proof**: Why: a spec, the nearest code and the tests can share the change's mistake, and the code it copied can be the odd one out among its peers.
- **What a PR first exposes counts as new**: Why: callers first meet it in this PR, whoever defined it.
- **Every name is followed into every related repo**: Why: a break outside the diff is easiest to miss, and judging a repo by its description misses consumers.
- **Findings read like a teammate's comment, asking, never telling**: Why: a review should start a conversation, as a good mentor's would, and a comment the author has to decode doesn't. A fix can be asked about or offered ("Can we add…?"), never ordered, since it's the author's call.
- **A finding carries its own context**: Why: the author knows their change, not what the review traced, so without the case, the consequence and the evidence they'd have to find it all again. Not a longer question: that stays a sentence or two, so the finding still reads like a teammate's.

## Questions

- This spec runs well over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose, and one that's cut can be undone later without anyone knowing why.
