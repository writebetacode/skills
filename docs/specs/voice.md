# Voice

`voice` is how every skill sounds. Anything a skill writes for a person, whether a reply, a question, a file or a post, is written by its rules, so it reads like one friendly teammate wrote it. You can also ask it directly to draft, reword or explain something.

## Why

Text that reads like an AI wrote it gets skimmed or distrusted, and when each skill sets its own tone, a review sounds harsher than a plan.

## What

A short recipe for how text for people reads: the point first, only the context a newcomer needs, everyday words, a warm mentor's way of asking, prose over bullets. Every other skill loads it before writing for a person; text only an agent reads never goes through it.

## Decisions

- **One home for tone**: every other skill loads `voice` and carries no tone rules. Why: tone rules kept in single skills drifted apart. A check fails any skill that drops the line loading it.
- **A recipe of what good text is, not a list of what to avoid**: Why: a model told what not to write still writes it under load, and a list of bans says nothing about what to write instead; skill sets that tested both found the recipe held better. The few tells that kept slipping through stay, as the contrast inside the recipe.
- **A ruleset Claude writes by, never a check after the fact**: Why: text should come out right the first time; a pass that rewrites it costs a second write and changes what was meant.
- **A skill, not a `CLAUDE.md` section**: Why: the rules travel with the plugin to every harness and eval run, where your `CLAUDE.md` doesn't load.
- **Replies and questions too**: Why: when they skipped it, they read colder than files.
- **Asking, never ordering**: Why: feedback should start a conversation.
- **Full links across repos**: Why: a host links `!590` to the current repo's own MR, so elsewhere it points at the wrong one.
- **An existing doc keeps its register, and a skill's own formats win**: Why: one chatty line in a formal doc stands out, and a template's shape is what its reader parses.
- **Explaining and drafting only when asked directly**: Why: read as standing rules, "never send" could hold back a comment another skill was asked to post.

## Acceptance criteria

- A long reply makes its point first, in prose, with no em dashes as punctuation, no bold lead-ins on bullets and no stock opener or closer.
- A standup reads as a teammate's quick update: short plain lines on what got done, what's next and what's blocked.
- A question or review comment says what was noticed, then asks one plain question.
- A PR, MR or issue in another repo is always a full link.
- Asked for a reply or message, it gives only the draft and never sends it.

## Out of scope

- Text only an agent reads, which is `prompt-writer`'s; sending or posting anything.
- A hook or second pass that checks text after it's written.
