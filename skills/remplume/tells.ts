const words = (...list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`, "gi");

export const TELLS: Record<string, RegExp> = {
  "dash as a joint": /[\u2013\u2014]/g,
  arrow: /[\u2190-\u21ff]/g,
  "smart quote, ellipsis": /[\u2018\u2019\u201c\u201d\u2026]/g,
  "semicolon between clauses": /\w; [a-z]/g,
  "filler adverb": words("simply", "just", "actually", "really", "basically", "genuinely", "truly", "incredibly", "deeply", "importantly"),
  "service opener": /^\s*(?:great|good catch|you're (?:absolutely )?right|certainly|absolutely|sure[,!]|i'd be happy|let me)/gi,
  "service closer, offer": /hope this helps|let me know if|feel free to|happy to help|want me to|would you like me to|i can also/gi,
  "throat-clearing, signposting":
    /here's the thing|here's why|the truth is|it turns out|it's worth noting|it's important to note|let's break|in summary|to summarize|overall,|key takeaways?|tl;dr|bottom line/gi,
  "inflated word": words(
    "delve",
    "leverage",
    "utilize",
    "robust",
    "seamless(?:ly)?",
    "elegant",
    "powerful",
    "comprehensive",
    "crucial",
    "pivotal",
    "intricate",
    "meticulous",
    "holistic",
    "streamline",
    "empower",
    "foster",
    "elevate",
    "unlock",
    "harness",
    "showcase",
    "underscore",
    "journey",
    "landscape",
    "realm",
    "tapestry",
  ),
  'inflated "is"': /serves as|stands as|functions as|plays a (?:key|crucial|vital) role|boasts/gi,
  "praise tail": /, (?:ensuring|allowing for|making it (?:ideal|easy|easier))/gi,
  "staged reveal": /(?:^|\. )the (?:result|catch|fix|problem|kicker|upshot)[?:]/gim,
  "contrast frame": /not just [^.]{1,40}, but|isn't [^.]{1,30}\. it's|it's not about/gi,
  "possessive inversion":
    /(?:\b(?:is|are|stays?|remains?)|'s|'re)(?: still)? (?:ours|yours|theirs)\b|\bwhat (?:matters|counts) (?:is|here)\b/gi,
  "slogan pair heading": /^(?:#{1,6} |\*\*)(?!\d+\. )[^\n.!?]{1,40}[.!?]\s+[^\n.!?]{1,40}[.!?]\**\s*$/gm,
  "mirrored halves": /\b(your|our|their|one|every|no|more|less|same|new) [\w-]+, \1 [\w-]+/gi,
  "buzz label":
    /\b\w+-(?:agnostic|first|native|driven|centric|powered)\b|\b(?:best-in-class|next-gen(?:eration)?|cutting-edge|game-chang\w*|world-class|state-of-the-art)\b/gi,
  // INFO: fc 04dec26 the byline policy opens every outside message with the goat 🐐, so it is not a tell
  emoji: /(?!\u{1F410})[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,
  "--- between sections": /^---\s*$/gm,
  "salience flag": /(?:^|[.!?:] +)(?:this|that|it) (?:matters|is what matters)[.!]|\bworth (?:naming|sitting with)\b|\bthe point is\b/gim,
  "jargon as decoration":
    /\bload-bearing\b|\bsmoking gun\b|\bhand-wav\w*|\bthe right move\b|\bnorth star\b|\bpressure-test\w*|\bmove the needle\b/gi,
  "mannered phrase": /\bearns? (?:its|their) (?:keep|place|spot|seat)\b|\blean(?:s|ing)? into\b|\bdoes the heavy lifting\b/gi,
  "verdict intensifier": /\bthe whole game\b|\bthe only thing that matters\b|\bthe best thing you can do\b/gi,
  announcer: /\bhere's where it gets\b|\b(?:let me be|to be) (?:clear|honest|direct)\b|\bthe honest (?:answer|version)\b/gi,
  "context leak": /\bas (?:discussed|mentioned|noted) (?:above|earlier|before)\b|\bper (?:our|the) (?:discussion|conversation|plan)\b/gi,
};

export interface Hit {
  tell: string;
  line: number;
  match: string;
}

export function detect(text: string): Hit[] {
  const prose = maskCode(text);
  const lineAt = (index: number) => prose.slice(0, index).split("\n").length;
  return Object.entries(TELLS)
    .flatMap(([tell, pattern]) => [...prose.matchAll(pattern)].map((m) => ({ tell, line: lineAt(m.index), match: m[0].trim() })))
    .sort((a, b) => a.line - b.line);
}

export function maskCode(text: string): string {
  const blank = (code: string) => code.replace(/[^\n]/g, " ");
  return text.replace(/```[\s\S]*?```/g, blank).replace(/`[^`\n]*`/g, blank);
}
