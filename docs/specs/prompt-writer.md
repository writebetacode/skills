# Prompt writer

## What it is

`prompt-writer` writes or tightens text an agent reads: a skill, an agent, a prompt, or the brief a skill hands a subagent. It's for anyone writing such text, and it's also the rule book this repo's own skills and agents are written by, so a change to it changes how every later edit to the plugin reads.

It's the counterpart of `voice`. `voice` is for text people read, `prompt-writer` for text a model reads, and neither covers the other's. When a request has more than one reading, it settles it with `same-page` first. When it needs the conventions of the repo it's writing for, it has `research` find them, then uses the answer rather than relaying the report.

## Why it exists

Every word in a skill or agent is paid for on every call that loads it, and padding buries the lines that matter. The opposite failure costs as much: step-by-step procedures, long rule lists and piles of examples narrow what a current model tries, when it would often find a better way on its own. And rules that clash, inside the text or with the instructions it loads alongside, leave the model guessing which one wins. `prompt-writer` exists to write the text that changes what the agent does, and nothing else.

## How it writes

The reader is a model that can work out the how on its own. So a prompt states what must hold and why, and spells out how only where the reader would otherwise get it wrong. Every line, a reason included, has to change what the model would do by default. A line that doesn't is cut.

Short is the result, never the goal. It used to aim for the leanest possible text, in clipped fragments and symbols, and moved away from that for two reasons. A rule whose purpose isn't obvious gets applied to the cases it's for, and only those, when the reader knows why, so a reason like that is never cut to save words; one the reader does as well without goes, like any other line. And a model's output drifts toward its prompt's style, so a prompt in clipped symbols gets clipped replies. It writes compact, plain sentences, using a symbol only where it can't be misread, and stops cutting where a shorter line could be misread.

One line of judgment beats a list of rules, and an example goes in only where a rule alone gets misread, since both narrow what the reader tries. "Match the surrounding code's comment density, naming and idiom" covers what three separate bans would, and the cases they'd miss.

It says each thing once, unless a different reader needs it too. A subagent never sees the conversation that started it, so its brief carries the context it lacks and can't look up, with files given as paths it reads itself rather than pasted in. Output another agent parses gets a fixed template.

Rules that clash get cut to one, whether the clash is inside the text or with the `CLAUDE.md` or `AGENTS.md` it loads with. When it isn't clear which should win, it asks.

Tightening keeps every behavior the original had, checked one by one. A tightening is meant to say the same thing in fewer words; one that quietly drops a behavior is a change nobody agreed to.

The exception is a line newer models have outgrown, which goes and is named, so you can put it back. There are four kinds. "Double-check your work": they check it unasked, and being told to costs more and finds nothing new. "Write out your reasoning": they reason before they answer, and some decline to show it. "IMPORTANT" and "be extra careful": taken at their word, they make a model overdo that one rule. "Always hand this to the specialist": a hand-off nobody gave a reason for costs more than it finds. Keeping every behavior used to protect these lines too, so prompts came back shorter but as costly to run.

A check stays when it names a failure the result wouldn't show, holds the work to written criteria, or guards something risky, and so does any other line whose reason only its author knows. Those do what the model wouldn't do by itself.

## Skills, agents and subagents

A skill comes before an agent. Each handoff to an agent loses context and adds latency, so it writes an agent only for a fresh look at another's work, parallel work where each part needs its own context, or reading too big for the caller's context. Asked for an agent anywhere else, it suggests a skill or a file the caller reads instead.

No skill or agent names a model. The skills run under several harnesses, and each one maps plain words to its own models. A skill starting a subagent sizes it by the job in those words: a lookup asks for the smallest model available at low effort, since a lookup on the session's top model at its highest effort wastes credits, while drafting or checking runs on the session's model at medium effort. A harness that can't set either runs the subagent like the session. A subagent whose reply the next step needs runs in the foreground, a line each skill that starts one carries word for word: Claude Code otherwise starts it in the background, the caller's turn ends there, and the turn its reply starts dropped the steps after it, a review's file and walk among them, on every model tried. Where only the background is on offer, the caller names the step the reply resumes at before its turn ends. Agent files carry no model or effort at all, because the skill starting one knows the job and sizes it there.

A skill's description is always in context and decides when the skill triggers, so it leads with the use case, names one trigger per distinct case, and holds all of the when-to-use; the body says only what to do once it has triggered. The body keeps what every path through the skill needs, and material only some paths need moves to sibling files it points to, saying when to read each, so a run loads only what it uses.

A skill with sibling files tells the model to read again, after a compaction, each file its current step names. Claude Code brings back only the start of a skill's main file after compacting a long session, so a step's sibling file drops out unseen and the run carries on without its rules.

Mechanical steps and hard preconditions, like lookups, parsing, or a check a later step relies on, go into a script beside the skill that says what to do when it fails, and the skill says only when to run it. Git and version logic written as prose was easy to get wrong; a tested script does it the same way every time.

A skill that other skills call never sets its own effort: effort holds for the rest of the turn, the calling skill's included.

## What it gives back

Asked for a prompt, it replies with only the prompt. A new file gets just its path. A changed file, a full rewrite included, gets its path and then each behavior the change alters, a line each, or one line saying it changes none. There's no lead-in, summary, note or caveat. Paths alone used to leave you reading the diff to learn what a reword changed, so the reply names what now behaves differently, never a summary of the file. Either way, the lines a tightening dropped as outgrown come last, one each: they're yours to put back, and you can't do that with one you never saw go.

Markdown it writes or edits comes out lint clean.

## What it leaves out

It doesn't test a prompt against real cases. It writes by these rules; whether a prompt still does its job is for a run on real cases to show, and in this repo that's the eval suite's.
