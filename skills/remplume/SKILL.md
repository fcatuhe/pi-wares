---
name: remplume
description: Write text for a reader outside the chat without Claude's tells, and route each kind of text to the voice, byline, skills and writer it needs. Read it before you write a doc, a PR or issue body, a message, a draft for the owner or a page. The writing policy and the azade skill point here.
---

# Remplume

Read this before you write, not after. The writing policy holds the short rules for every text. This skill adds the routing below, the tells the policy leaves out, and a detector to run before you hand the text over.

## What each text needs

Find the text in the table, load what its row names, then write.

| Text | Reader | Voice | Byline | Read first | Writer | Before handoff |
| --- | --- | --- | --- | --- | --- | --- |
| Chat reply in the session | owner | plain | no | writing policy | you | nothing |
| Prompt or message to an agent | agent | plain | no | writing policy | you | nothing |
| Code comment | developer | plain | no | code comment policy | you | nothing |
| Commit message | developer | plain | no | git policy | you | nothing |
| PR or issue body, review comment | reviewer | Azade | yes | `pull-request` for a PR, `azade`, this skill | you | detector |
| Repo doc: README, AGENTS.md, skill, policy | contributor or agent | project | no | this skill | you | detector |
| Message Azade sends: Slack, mail, GitHub comment | colleague or outsider | Azade | yes | `azade`, this skill | you | detector, then send only what the owner asked for |
| Draft the owner sends: mail, Slack, post, deck, proposal | the owner's reader | owner, first person | no | `azade`, this skill | you | detector, then show the owner and wait |
| Published text: website page, guide, manual, official document | stranger | project | no | `azade`, this skill | GPT writer, from your brief | detector, fact check, then the owner approves |

- A repo doc that strangers read to use a product, such as a user guide in `docs/`, counts as published text.
- The catalog below is for English. In French, follow the writing policy and the owner's own phrasing, and skip the detector.

## Tells to avoid

The writing policy already bans dashes, filler adverbs, staged framings, slogan pairs, mirrored halves, buzz labels and recaps. Avoid these too, and write the plain version.

### Words

| Tell | Example | Write instead |
| --- | --- | --- |
| Jargon as decoration | `load-bearing`, `smoking gun`, `hand-waving`, `the right move`, `north star`, `pressure-test` | the literal claim: `the import fails without it` |
| Mannered phrase | `earns its place`, `worth sitting with`, `lean into`, `does the heavy lifting` | what the thing does |
| AI vocabulary | `delve`, `robust`, `seamless`, `leverage`, `pivotal`, `underscore`, `landscape`, `foster`, `harness` | a common word, or the number behind it |
| Avoided `is` | `serves as`, `stands as`, `functions as` | `is` |
| Honesty marker | `to be honest`, `honestly`, `the honest answer` | nothing: say it |

### Sentences

| Tell | Example | Write instead |
| --- | --- | --- |
| Salience flag | `This matters.`, `Worth naming:`, `The point is` | the consequence: `Without it, the import drops rows.` |
| Verdict intensifier | `the whole game`, `the only thing that matters` | the claim at the size you can show |
| Announcer | `Here's where it gets interesting`, `Let me be clear` | the point itself |
| Fake aphorism | `instrumentation is the unlock` | the literal claim: `with traces we found the slow query` |
| Staccato run | `No queue. No retries. No drift.` | one sentence: `It needs no queue and no retries.` |
| Noun stack | `coverage-aware ledger-derived cost projection` | a sentence with a verb: `show a cost as exact only when every charge is in` |
| Praise tail | `, ensuring a smooth experience` | cut it, or state the effect as its own fact |

### Structure

| Tell | Write instead |
| --- | --- |
| A forced triad: three items when you have two or four | the items you have |
| A heading the first sentence repeats | a first sentence that adds a fact |
| A doc that narrates its own changes: `now uses`, `no longer` | the current state, for a reader who never saw the old one |
| A context leak: `per the plan`, `as discussed`, a ticket code the reader cannot open | the fact the reference stood for |
| Writing about the document: `This section covers` | the subject itself |

Use bullets led by a bold term only in text the reader scans for one item, such as a review, a trade-off or debugging notes. Write an announcement, a post, a mail or a page as prose. The detector does not flag them, since a blind test preferred them to rewrites in scanned text, see the [04dec26 results](../../extensions/policies/policy-writing/README.md#claude-opus-5-5-high-04dec26).

## Check before handoff

Write the text to a file, then run:

```sh
node <this skill's directory>/detect.ts draft.md
```

It prints one `line: tell: match` per hit and exits 1 when it finds any. It skips code blocks and inline code. Rewrite the whole sentence around each hit, since a synonym leaves the shape that gave it away. Keep every name, number, link and claim. Leave a hit that is right in context, such as a tell quoted on purpose, and tell the owner which ones you left.

The detector only sees the word and sentence tells. Read the text once more for the structure tells, and for a run of sentences with the same length and shape.
