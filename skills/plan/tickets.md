`tickets/NN-<mr>.md`, for people (the voice line applies): one per MR, NN = merge order, by its kind's template in [../ticket/templates.md](../ticket/templates.md).

ACs, each in exactly one ticket, from the request, held to the specs' intent and promises: one per behaviour the change adds, alters or removes. Where nothing can fail first, verbatim:

- only specs: `specs ship (docs only: no new test)`;
- no behaviour change: `[<what it covers>: ]suite passes (no behaviour change: no new test)`, prefixed when an MR has several;
- a dependency bump: `<package> <to>: suite passes (the bump is config: no new test)`, plus one tested AC per breaking change.
