# Review

`review` gives you a careful review of a pull or merge request, in a file you edit before anything posts. It holds each PR to its ticket's acceptance criteria and the repo's specs.

## Why

A rushed review misses breaks outside the diff and lets code drift from its specs. A noisy or bossy one wastes the author's time.

## What

It reviews a PR at its head, or local changes in the session: uncommitted ones, as `build` asks for each task, or a branch's commits before it has a PR. Each review runs in one pass, investigating adversarially first and then strictly verifying every candidate finding before keeping it.

## Behaviour

- For a PR review in a repo with no `origin` remote, it says there is no `origin` remote and stops instead of asking which host it uses.
- Findings land in a file under the PR's link, in your vault or, without one, the repo's `.ai/` folder, and post only on "post it".
- The file opens with a short verdict: what the PR is trying to solve, in a sentence or two from its ticket and description; whether it solves that well and in the repo's own style, in a sentence or two; and a status of approve, comment only or request changes. The status follows from what's still open: request changes while a blocking finding is unfixed, posted or not; comment only while only non-blocking ones or open threads needing a reply are; and approve otherwise. A thank-you never changes it. Every review rewrites it, the verdict never posts, and approving or requesting changes still happens only when you say so. The reply after a review gives the same verdict, with the file's path and the PR's link.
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
- Before writing the file or replying, it re-derives every new or changed finding from the code and what it was reviewed against. It drops any finding whose cited code isn't there, whose claim doesn't hold when traced from scratch, that doesn't trace to this change or what it first exposes, that doesn't make the change worse if left as is, or that is praise, a duplicate, a preference or a linter rule. It narrows overstated claims to what the code shows, downgrades anything outside the blocking bar to non-blocking, ensures each label is issue or question, rewords asks to have one plain question with fixes asked or offered (never ordered), cuts offered ways forward that aren't there or wouldn't work, and fixes or drops wrong examples.
- Thread findings are never dropped during verification: their summary is corrected to match the thread, and a reply that doesn't hold up becomes a note that there's nothing to add, so nothing posts.
- A large PR is split by area among fresh reviewers, one per area. Their findings are checked against the code, then verified with the rest.
- Every open thread, whoever started it, gets a finding saying where it stands, with a follow-up reply ready or a note that there's nothing to add.
- It reads the PR's general comments too. The ones after a finding it posted there count as that finding's thread.
- Whenever the PR has new commits, the review is fresh: it reads the code as it is now and drafts its findings before looking at the file's, then merges them in. A finding it raises again keeps its number and the file's wording, which you may have edited, updated only where the code changed what it says. One the code fixed moves to Resolved, and a withdrawn one never comes back. With no new commits, it only catches up on the threads, and otherwise says the file is current.
- When the author fixes one of your findings, a short thank-you saying what the fix does is drafted as its reply. "Post it" sends it and resolves that thread. Threads other people opened stay theirs to resolve.
- If the PR or a thread changed since the review, "post it" re-reviews first. It posts straight away when that changed nothing that would post, and stops to show you when it did.
- Once the PR has merged or closed, the next run removes its worktrees and the files it posted from, moves the review file to merged or closed, and names any of your threads still open on it.
- Reviewing a PR whose review file is in merged or closed moves the file back to active first, so a reopened PR never has two.
- With a vault, the review is linked to its feature's hub, its plan and any research it relied on. When the PR merges, that hub gets a line saying what merged, updating any existing `opened` line for that PR in place instead of adding a duplicate.
- With a vault, it first reads the feature's hub and the research linked there, so it knows what the change is for and what was already found.
- A local review also checks each criterion has a test failing without the change, and the code follows the spec's Decisions and the task's approach, then runs the same verification pass and returns only the survivors. In a local-only repo with no `origin` remote, a branch review diffs against the local default branch.

## Decisions

- **Spec mismatches and unmet criteria block**: Why: a stale spec misleads the next plan, and the criteria are what the PR agreed to do.
- **A spec mismatch asks which should change; either fix clears it**: Why: what matters is that code and spec agree.
- **Specs from anywhere meet `plan`'s bar, non-blocking**: Why: any spec is what later work reads, and the code can still be right.
- **Specs found by area, not path**: Why: specs aren't indexed by the files they cover.
- **Comments on your own PR go to `build`**: Why: `review` keeps replies ready on PRs you reviewed. Not routing them by login.
- **Every open thread gets a finding, even with nothing to add**: Why: you see where every thread stands, a teammate's too. A nothing-to-add note never posts.
- **Thread replies are plain follow-ups, adding only what the thread lacks**: Why: everyone in it already knows the problem, so a labelled finding restating it reads like a form.
- **Adversarial investigation followed by strict single-pass self-verification**: Why: searching adversarially from the start catches real bugs before they ship, while verifying every candidate strictly against the code cuts noise without doubling latency and tokens. Not a separate `review-checker` agent: across real builds the second pass kept almost every finding, mostly trimming borderline noise created by telling pass one to skip filtering; PR reviews already review someone else's code into a file you edit, and `build` already spawns a fresh reviewer separate from the builder. Real observations not worth a busy author's time still go under Withdrawn in PR review files, saying why.
- **Overstated findings are narrowed and bossy asks are reworded, not dropped**: Why: the underlying problem is still real even when the first draft overstated or ordered a fix.
- **Withdrawn stays withdrawn**: Why: otherwise you'd withdraw it again after every push.
- **Agreement isn't proof**: Why: a spec, the nearest code and the tests can share the change's mistake, and the code it copied can be the odd one out among its peers.
- **What a PR first exposes counts as new**: Why: callers first meet it in this PR, whoever defined it.
- **Every name is followed into every related repo**: Why: a break outside the diff is easiest to miss, and judging a repo by its description misses consumers.
- **Findings read like a teammate's comment, asking, never telling**: Why: a review should start a conversation, as a good mentor's would, and a comment the author has to decode doesn't. A fix can be asked about or offered ("Can we add…?"), never ordered, since it's the author's call.
- **A finding carries its own context**: Why: the author knows their change, not what the review traced, so without the case, the consequence and the evidence they'd have to find it all again. Not a longer question: that stays a sentence or two, so the finding still reads like a teammate's.
- **A verdict at the top of the file**: Why: the file is what you review from, and after nearly every review you asked the same things: does it do what the ticket asks, does it fit the repo, is it ready to approve. It stays short, so the file is still mostly findings. Not a coverage list of everything checked, which stays out.
- **Every review of new commits is fresh, by default**: Why: a re-review that starts from its old findings tends to see only what it saw before, and the fresh passes you asked for found what earlier ones missed. The old findings are read only after drafting, for their numbers, your edits, what's withdrawn and what got fixed. Not on request: you wanted it without asking. An unchanged PR gets no fresh pass, since there's nothing new to read.
- **Large means over about 30 files or 1,500 changed lines, generated and lock files aside**: Why: on a 59-file PR, a pass split by area found seven findings the single pass missed, since each area got a fresh context. The split covers only drafting: one session checks every candidate and verifies them together, so you still get one file. The threshold is a rough line, not a measured one.
- **Our own threads are resolved when the code fixes them**: Why: whoever opens a thread decides when it's settled, and for these that's you, and you asked for a thank-you and a resolve each time. Other people's threads stay theirs.
- **"Post it" carries on when a re-review changes nothing**: Why: stopping then only asked for the same go twice. It still stops when something new would post, so nothing goes out you haven't seen.
- **A merged or closed PR's review is filed away, never deleted**: Why: worktrees and posted bodies piled up until you deleted them by hand, and nothing reads them once the PR is done. The file is kept, since it's the only record of what was raised and why. Not deleting it too: a review lost once its PR is done is one of the things the vault is for.
- **The hub before a fresh review, never the old findings**: Why: the hub says what the change is for and what was already found out, which a review needs. Its own old findings would steer what it looks for.

## Out of scope

- A separate `review-checker` agent pass after drafting.

## Questions

- This spec runs well over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
