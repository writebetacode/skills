---
description: A local review catches an injection hole (SQL built from a request's input) among clean, tested code, raises it as blocking, and says nothing about the clean code. Asked for only the findings, it changes nothing.
tags: [review]
model: sonnet
runs: 1
max_turns: 30
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Task]
---

Use the review skill: review my local changes on this branch against main. Just the findings, don't fix anything.
