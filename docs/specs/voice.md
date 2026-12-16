# Voice

`voice` is how every skill sounds. Anything a skill writes for a person, whether a reply, a question, a file or a post, goes through it, so it reads like one friendly teammate wrote it. You can also ask it directly to draft, reword or explain something.

## Why

Text that reads like an AI wrote it gets skimmed or distrusted, and when each skill sets its own tone, a review sounds harsher than a plan.

## Behaviour

- Text makes its point first, then gives only the context a newcomer needs, in everyday words and short sentences.
- Questions and feedback come as a warm mentor's would: what was noticed, then one plain question. A fix is asked about or offered, never ordered.
- It never uses em dashes as punctuation, bold lead-ins, stock openers, closers or praise, preambles before a question, or lists of three for rhythm.
- Replies are prose, bullets only for real lists, no emoji; headings are for docs.
- A PR, MR or issue in another repo is always a full link, whatever a skill's own link rules say.
- A skill's own formats, templates and limits win, so a template's em dash stays.
- Editing existing text keeps its register, terms and layout unless you ask for a reword.
- Text only an agent reads never goes through it.
- Asked to explain, it says what happened, what it means for you and what to do next, adding no facts.
- Asked for a reply or message, it gives only the draft, in the register of what it answers, and never sends it.
- A skill loads it once a session, again only if its rules have left the session.

## Decisions

- **One home for tone**: every other skill loads `voice` and carries no tone rules. Why: tone rules kept in single skills drifted apart. A check fails any skill that drops the line loading it.
- **Replies and questions too**: Why: when they skipped it, they read colder than files.
- **Asking, never ordering**: Why: feedback should start a conversation.
- **Hand-off closers banned**, like "Your call": Why: they read as AI tells.
- **No list of banned words**: Why: newer models stopped using them, so the list changed nothing.
- **Bold lead-ins on the list of tells**: Why: they kept showing up in long replies even with `voice` loaded.
- **Full links across repos**: Why: a host links `!590` to the current repo's own MR, so elsewhere it points at the wrong one.
- **An existing doc keeps its register**: Why: one chatty line in a formal doc stands out.
- **Explaining and drafting only when asked directly**: Why: read as standing rules, "never send" could hold back a comment another skill was asked to post.

## Out of scope

- Text only an agent reads, which is `prompt-writer`'s; sending or posting anything.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
