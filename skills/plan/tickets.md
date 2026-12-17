`tickets/NN-<mr>.md`, for people (the voice line applies): one per MR, NN = merge order, its tasks file's NN: that MR's slice of the specs, its what and why, and the ACs its tasks target. Never how. Written per [../ticket/templates.md](../ticket/templates.md), its kind's template, so filing it needs no rewrite.

ACs: observable, each in exactly one ticket. ✗ `SavedSearch rows persist` ✓ `A saved search reruns with its filters`. From the plan's `specs/` alone, per spec only its change since its `spec:` line commit (`git show <commit>:<path>` in its repo; missing → new): new → each acceptance criterion; edited → each criterion added or changed, each removal Out of scope names (AC: behaviour gone); slimmed, reworded, merged or moved to this shape from an older one → none for what behaves as before (no test can fail first). A ticket AC may be finer than the spec criterion it comes from.

Where nothing can fail first, a fixed AC, verbatim:

- ships only specs: `specs ship (docs only: no new test)`;
- changes no behaviour (a rewrite): `suite passes (no behaviour change: no new test)`; several tasks with this AC in one MR → one each, starting with what it covers, since an AC sits under exactly one task: `<what it covers>: suite passes (no behaviour change: no new test)`; a committed task keeps the AC it has, since a revision leaves it byte-for-byte;
- bumps a dependency ([tasks.md](tasks.md)): `<package> <to>: suite passes (the bump is config: no new test)`, plus one tested AC per breaking change.

A repo whose specs change but that gets no ticket → one ticket there, shipping them.
