---
name: remplume
description: Find and remove Claude's writing tells, such as salience flags, decorative jargon and mannered phrases, from text written for a reader. Use before handing over a draft, a PR body, a post or a doc, or when the owner asks to remplume a text or remove claudisms.
---

# Remplume

A detector flags the tells a reader spots in Claude's prose. You rewrite the flagged sentences and keep every fact.

## Detect

Write the text to a file, then run:

```sh
node <this skill's directory>/detect.ts draft.md
```

It prints one `line: tell: match` per hit and exits 1 when it finds any. It skips code blocks and inline code. The patterns live in [`tells.ts`](./tells.ts), shared with the [`policy-writing` eval](../../extensions/policies/policy-writing/README.md).

## Rewrite

- Rewrite the whole sentence that holds a hit. Swapping one word for a synonym leaves the shape that gave it away.
- Say the fact the tell stood in for. `This matters.` becomes the consequence: `Without it, the import drops rows.`
- Keep every name, number, link and claim. Write a `[placeholder]` rather than invent a detail.
- Keep bullets led by a bold term. A blind test preferred them to rewrites, see the [04dec26 results](../../extensions/policies/policy-writing/README.md#claude-opus-5-5-high-04dec26).
- Leave a hit that is correct in context, such as a tell quoted on purpose, and tell the owner which ones you left and why.

Run the detector again until it exits 0 or only the hits you chose to leave remain.

## Read for what it misses

Regexes cannot see these, so read the text once for them:

- A noun stack that needs a second read. Unpack it into a sentence with a verb.
- An answer that is announced before it is given, or a section that ends on a recap of itself.
- A run of sentences with the same length and shape.
- A sentence that assumes the reader saw the conversation, the plan or the ticket.
