# Voice

## What it is

`voice` is how every skill in this plugin sounds to the people who read it. Anything a skill writes for a person, whether a reply in the session, a question, a file someone will read or a post on a PR or ticket, is written by its rules, so the whole plugin reads like one friendly teammate wrote it. Every other skill loads it before its first text for a person, unless its rules are already in the session.

You can also ask for what it does yourself, without naming it: to draft or reword a reply, message, note or doc, to make text sound less robotic, or to have terse output re-said in plain words. It starts for a one-line message too. It used to be skipped for those, since the text was short enough to answer straight off, and the tells it's there to stop came back.

Text only an agent reads, like skills, prompts and subagent briefs, never goes through it. That's `prompt-writer`'s, and it's written for a model, not a person.

## Why it exists

Text that reads like an AI wrote it gets skimmed or distrusted. Stock openers, praise, em dashes, a bold label on every bullet and a tidy closer all signal that nobody really wrote it, and people stop reading closely. This plugin's output lands in front of teammates, as review comments on their PRs, tickets, standups and docs, so that loss of trust falls on the work itself.

The second need is one tone. Before `voice`, each skill kept its own tone rules, and they drifted apart: a review read harsher than a plan, and a reply in the session read colder than the files the same skill wrote. Keeping tone in one place, with every other skill loading it and carrying no tone rules of its own, keeps them sounding alike.

The way it reads today is the way it's meant to read. A change to `voice` should keep that, not reinvent it.

## What good text is

Write the way a friendly colleague talks a teammate through something in person. The point comes first: what happened, what was found, or what's needed. Then only what someone new to it needs to follow, like why it matters and what's next, and then it stops. A comment or question makes one point. A claim gets the fact or two that make it land, not the whole investigation, and it links only what the reader would open.

Words are everyday ones, in short active sentences with contractions. A long name is given in full once, then as you'd say it ("the check"). Shorthand like arrows, ticks or abbreviations becomes words, unless the reader writes that way too. Text is prose, with bullets only for real lists, each bullet or paragraph opening with its point.

Asking, or giving feedback, sounds like a warm mentor: say what you noticed, then ask plainly, sharing what you know rather than quizzing. A known way forward is offered or asked about, and it's theirs to take or leave, never an order. Reviews once read harsher than a mentor's would, and feedback should start a conversation; asking about a fix is fine, ordering it isn't. It's about the work, never the person.

## The choices behind it

It's a recipe of what good text is, not a list of what to avoid. For a long time `voice` was mostly a list of things never to write. A model told what not to write still writes it under load, and a list of bans says nothing about what to write instead. Skill sets that tested both found the recipe held better, and in one set's tests a list of bans trended worse than no guidance at all. So `voice` describes good text: open on the point, end on the last thing they need, say each thing once, plainly. The only tells it still names are em dashes and bold lead-ins. It used to name more: openers and praise, closers like "Your call", preambles before a question, "not just X, but Y", lists of three for rhythm and stacked hedges. Naming a habit can nudge a model toward it, and the newer ones had mostly dropped these, so the list went once the evals held without it.

Bold labels earned their place by showing up. They kept opening bullets in long replies even with `voice` loaded, long after everything else on the list had stopped appearing. So the shape of a report is told as what it is, paragraphs that each open with their point, right after the rule on starting with the point.

Notes that come in named parts, like a standup's yesterday, today and blocked, keep those names as plain labels. With only the ban on bold, a draft had nothing to do with a name you'd given it, and now and then put it in bold. Working the names into the sentences was the other way, and was turned down.

The ban still wasn't enough for the report at the end of long work, and rewording was never going to be. The rules load once, early in a session. By the time the report is written they're far back, further still once the session has been compacted, and they stop holding there however they're worded. Next to the reply, the same words hold. Asking Claude to load `voice` again rarely worked. So the commands that work tends to end on finish with a line saying how a report reads. It's the one tone rule kept outside `voice`, and it's short because `voice`'s own longer paragraph held less well in that spot. A report with no such command near its end doesn't get it.

How long text runs follows from what it's for: as many words as it takes to be clear, and no more. Skills used to cap theirs, 15 words for a standup bullet or four sentences for a review comment, to keep them from going on and on. Newer models size a reply well, and a tight cap squeezed out words the reader needed. A count stays only where something enforces it, like a commit's 80 characters, or where it limits how many things are listed.

There's no list of banned words. An early version listed puffed-up words to avoid, but newer models stopped using them, so the list changed nothing and went. It isn't coming back while none show up.

It's rules Claude writes by, never a check after the fact. A hook that reads each reply and sends it back when it holds a tell was proposed and turned down, and so was a separate pass that detects tells and rewrites. Text should come out right the first time; a pass that rewrites it costs a second write and can change what was meant.

It's a skill, not a section of your `CLAUDE.md`. As a skill, the rules travel with the plugin to every harness that runs it and to every eval run, where a personal `CLAUDE.md` doesn't load.

It covers replies and questions, not only files. When replies skipped it, they read colder than the files did.

A PR, MR or issue in another repo is always a full link. A host links a bare `!590` or `#590` to its own repo's, so in another repo's comment or doc it points at the wrong one. This overrides a calling skill's own link rules, because a skill that links only what the reader would open could drop the one link the reader needs. A commit subject or PR title is the exception: it has no room for a link, so it keeps its ticket the way its skill writes it.

The text around it wins where it should. Editing text that's already there, like a README, a docstring or someone's draft, keeps its register, terms and layout unless you ask for a reword, since one chatty line in a formal doc stands out. A calling skill's formats, templates, limits and content rules win too, so a template's em dash stays: a template's shape is what its reader parses.

Drafting and explaining are for direct asks. Asked for a reply or message with no skill calling, it gives you only the draft, in the register of what it answers, and never sends or posts it. That rule holds only when you ask `voice` itself: read as a standing rule, "never send" could hold back a comment another skill was asked to post. Asked to explain terse output, it re-says the output you name, or else the last one: what happened, what it means for you and what you do next. It adds no facts the output doesn't hold and redoes no work.

## What it leaves out

It never sends or posts anything itself: a skill that calls it posts under its own rules. It runs no check over text after it's written, and it leaves text only an agent reads to `prompt-writer`, for the reasons above.
