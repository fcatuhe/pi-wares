# policy-writing

Appends [`policy.md`](./policy.md) to the system prompt: how every reply, commit, doc and piece of copy is written. It holds only the rules a measured model still breaks, and the eval below decides what stays.

## Eval

[`eval/eval.ts`](./eval/eval.ts) sends each task in [`eval/tasks/`](./eval/tasks/) through `pi -p`, with every other policy loaded, once without this policy (`none`) and once with it and the [`remplume`](../../../skills/remplume/SKILL.md) skill it points to (`policy`). It then counts tells, using the list in remplume's [`tells.ts`](../../../skills/remplume/tells.ts), in the replies, with code blocks and inline code taken out.

```sh
node extensions/policies/policy-writing/eval/eval.ts run --model anthropic/claude-opus-5-5 --thinking high --runs 3 --jobs 5
node extensions/policies/policy-writing/eval/eval.ts score /tmp/policy-writing-eval-XXXXXX
```

`run` prints the tables below and the directory that holds every reply. `score` recounts a directory, for a tell added after the run. The defaults make 90 pi calls, about 10 minutes. Each call runs in a fresh copy of [`eval/fixture/`](./eval/fixture/) with `git init`, so `policy-git` loads and the code task has a file to edit.

The tasks cover a concept question, a trade-off, a stack trace, a code change with tools, a commit message, a README, a code review, a PR body, landing page copy and an outbound email. Five B2B tasks, where slogans and ownership framings show up most, cover a pitch deck, a product sheet, an internal announcement, a LinkedIn post and a proposal summary.

How to read a run:

- `none` breaks a rule and `policy` holds it: the rule earns its tokens.
- 0 in both columns: the model's own habit, and the rule can go. The tell stays counted, so a new model that regresses shows up.
- High in both columns: the rule does not work as written. Reword it and run again, or drop it.

Bold-led bullets get their own row and stay out of the per-task totals, since they are kept on purpose.

## Results

### claude-opus-5-5, high, 04dec26

This run adds the policy's pointer to the [`remplume`](../../../skills/remplume/SKILL.md) skill, loaded in the `policy` condition, and six tells from remplume's detector, which now holds the tell list: salience flag, jargon as decoration, mannered phrase, verdict intensifier, announcer and context leak. 15 tasks, 3 replies each.

| Tell | none | policy | policy, no skill |
|---|---|---|---|
| dash, arrow, smart quote | 20 | 0 | 0 |
| filler adverb | 6 | 0 | 3 |
| mirrored halves | 5 | 0 | 2 |
| emoji, not counting the byline goat | 6 | 0 | 0 |
| staged reveal | 0 | 1 | 1 |
| `---` between sections | 9 | 3 | 3 |
| the six new tells | 0 | 0 | 0 |
| bullet led by a bold term | 107 | 79 | 65 |
| chat reply opening on a heading or label | 5/15 | 0/15 | 1/15 |
| mean words | 274 | 232 | 240 |

- **The skill:** with it, the policy column holds every tell at 0 but one staged reveal and three `---`. Its first wording, "Keep bullets led by a bold term", took them from 4 to 38 in the announce, landing, pr, proposal and readme replies. The current wording, which keeps them to scanned text, brings those five tasks back to 0. The remaining 79 sit in review, tradeoff, explain, debug, code and onepager.
- **The new tells:** none fires in the eval, with or without the policy. The other policies stay loaded in `none`.
- **Real sessions:** the detector also ran over 11,761 Opus 5.5 replies from 45 days of pi sessions, 1.88M words. Bold-led bullets came to 13.3 per 1,000 words. The six new tells found five real hits in total, and their first, wider patterns mostly flagged literal uses such as `fails quietly` and real lists of three, so they were cut back.
- **Dropped:** one-word triads and staccato runs. In real sessions almost every triad was a real list.
- **Editor pass, dropped:** GPT-6.2 Sol and Opus 5.5 each rewrote the 45 `policy, no skill` replies, taking bold-led bullets from 65 to 0 and the other tells from 9 to 0, with no fact lost. In blind pairs against the draft, an Opus judge picked the draft 33 to 12 over Sol's edit and the edit 27 to 18 over Opus's. A Sol judge picked the draft 25 to 20 over both. The draft won review, tradeoff and onepager 33 to 3, where the reader scans for one item. The owner picked the draft in 7 of 10 blind pairs.

### claude-opus-5-5, high, 24oct26

This run checks the policy after its rewrite in plain English, with facts as statements and instructions as commands. The other policies were rewritten the same way, so the `none` column changed too. 15 tasks, 3 replies each.

| Tell | none | policy |
|---|---|---|
| dash, arrow, smart quote, semicolon, `---` | 41 | 0 |
| filler adverb | 11 | 0 |
| possessive inversion, slogan pair, buzz label | 7 | 0 |
| mirrored halves | 7 | 3 |
| bullet led by a bold term | 117 | 70 |
| chat reply opening on a heading or label | 4/15 | 0/15 |
| mean words | 299 | 252 |

The rewrite kept every result of the 23oct26 run. The three mirrored halves left with the policy are the same real list, `their services, their alerts`, which names what product teams own. The one offer left, `if you want me to make the change`, closes a debug reply that could not edit the service repo.

### claude-opus-5-5, high, 23oct26

The first run after adding the rules from a slide deck review (actor first, one statement per heading, no recap, no buzz label) and the five B2B tasks. Four tells were added for them. 15 tasks, 3 replies each.

| Tell | none | policy |
|---|---|---|
| possessive inversion | 3 | 0 |
| slogan pair heading | 2 | 0 |
| mirrored halves | 13 | 1 |
| buzz label | 1 | 0 |
| dash, arrow, semicolon, `---` | 40 | 0 |
| filler adverb | 8 | 1 |
| emoji | 6 | 0 |
| bullet led by a bold term | 134 | 70 |
| chat reply opening on a heading or label | 5/15 | 2/15 |
| mean words | 303 | 249 |

- **Kept:** the four new rules. The B2B tasks produced `Your engineers' rules stay yours`, `You built the platform. Don't route around it.`, `your data, your models` and `data-driven` without the policy, and none of them with it. The one mirrored pair left, `their services, their alerts`, lists what product teams own.
- **Unmeasured:** recaps have no tell.
- **Detector noise:** both chat openings flagged with the policy are whole bold sentences that carry the answer, not labels.
- **Side effect:** with the policy, every landing heading opens on `Tally` plus a verb: plainer and repetitive.
- **Totals:** the B2B tasks came out shorter with the policy, proposal 370 to 165 words, onepager 281 to 186.

### claude-opus-5-5, high, 29sep26

Two runs of the 10 tasks, 3 replies each. The first compared no style against the retired `output-style` ware, which was about 950 words: a 21-row table of tells, then form, claims and a Default or Prose shape. The second compared no style against this 8-line policy.

| Tell | none | output-style | none | policy |
|---|---|---|---|---|
| dash as a joint | 9 | 0 | 9 | 0 |
| arrow | 13 | 0 | 12 | 0 |
| smart quote, ellipsis | 2 | 0 | 0 | 0 |
| semicolon between clauses | 7 | 0 | 3 | 0 |
| filler adverb | 7 | 1 | 9 | 1 |
| staged reveal | 1 | 0 | 1 | 0 |
| `---` between sections | 4 | 0 | 5 | 0 |
| bullet led by a bold term | 107 | 68 | 96 | 95 |
| chat reply opening on a heading or label | 3/15 | 0/15 | 3/15 | 0/15 |
| service opener or closer, signposting, inflated words, praise tail, contrast frame, emoji | 0 | 0 | 0 | 0 |
| mean words | 332 | 318 | 334 | 309 |

- **Kept:** ASCII punctuation, the period over `;`, filler adverbs, and opening on the sentence that carries the answer. Without that last rule, 3 of the 5 chat tasks started with `## The difference` or a bold label.
- **Dropped:** most of the table of tells, which Opus 5.5 does not commit even without the rule. Also "commit bodies wrap at 72", since the model wraps at 68 to 73 unprompted, and sentence-case headings, which were never violated. `---` went too: it only showed up in landing copy, and this policy holds it at 0 without naming it.
- **Dropped, the Prose style:** without it, landing copy and email came back clean. The style only swapped `---` and bold labels for headings.
- **Unsolved:** bold-led bullets. The old rule, "never a run of bullets each opening with a bold term and a colon", only brought them from 107 to 68. The model reads a numbered `**Role comes from the request.**` as a heading, not as a bold term. A rule comes back only with wording that measurably moves the count.
- **Unmeasured:** the claims rules and holding a position. No task tests them yet, and they are kept because they are cheap and the stakes are high.
