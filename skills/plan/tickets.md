`tickets/NN-<mr>.md`, for people: one per MR, NN = merge order, by its kind's template in [../ticket/templates.md](../ticket/templates.md).

ACs, each in exactly one ticket, held to the specs' intent and promises: one per behaviour the request asks to add, alter or remove. An edge case or guard it never raised → no AC, since each one costs code and a test. Where there's nothing to test, verbatim:

- only specs: `specs ship (docs only: no new test)`;
- no behaviour change: `[<what it covers>: ]suite passes (no behaviour change: no new test)`, prefixed when an MR has several;
- a dependency bump: `<package> <to>: suite passes (the bump is config: no new test)`, plus one tested AC per breaking change.
