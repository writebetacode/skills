`specs/<area>.md`: one per domain area (a skill, `payments`), named for it, never for a plan or change; every change to an area updates it.

A spec is the context behind its area's intent, for people (the voice line applies): someone new to the area, months later, without the conversation, research or tickets, reads it and can change the area without undoing what it's for. Under `# <Area>`, in prose under headings of your choosing, it says:

- what the area is and does, for whom, and the areas and people it works with;
- why it exists: the need, who has it, what it costs without it;
- the choices that shape it, each with its why and what it was chosen over, so a later change doesn't undo one unknowingly; a bug's proven cause is the why of the choice it shapes;
- the promises it keeps whatever the implementation (✓ `nothing posts until you say so`), and what it deliberately leaves out, and why.

As long as that takes, at most a 5–10 minute read. No acceptance criteria (tickets carry them), no how it's built (components, code layout, interfaces, storage, tests, repos, upgrades: tasks), no links or ticket keys. ✗ `LockoutService in auth/ stores the lock time in Redis` ✓ `A locked-out user sees when they can try again, so they stop guessing and calling support`.

Area with a spec: its base version, rewritten as today's truth (another shape, acceptance criteria included: keep its intent, drop the rest); a choice this change overturns → the new one, and why; one it keeps, its why never written down → left so, never asked: the why is owed by whoever changes it. New area: only what this change defines.

A question only the user can answer → `Open: <question> (assuming <answer>)` under a last `## Questions` heading; settled → its answer folded into the text, the line dropped, and the heading with its last line.
