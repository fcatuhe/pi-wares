import { readFileSync } from "node:fs";
import { detect } from "./tells.ts";

const [path] = process.argv.slice(2);
const text = readFileSync(path && path !== "-" ? path : 0, "utf8");
const hits = detect(text);
for (const { line, tell, match } of hits) console.log(`${line}: ${tell}: ${match}`);
process.exit(hits.length ? 1 : 0);
