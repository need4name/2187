// Scramble or unscramble the parts of the story that shouldn't be tripped over.
//   npx vite-node tools/world/scramble.ts open src/content/world/found.json          prints it in plain words
//   npx vite-node tools/world/scramble.ts shut plain.json src/content/world/found.json   writes it scrambled
import { readFileSync, writeFileSync } from "node:fs";
import { shut, unshut } from "../../src/world/shut";

const [what, from, to] = process.argv.slice(2);
if (what === "open") console.log(JSON.stringify(unshut((JSON.parse(readFileSync(from, "utf8")) as { shut: string }).shut), null, 2));
else if (what === "shut" && to) {
  const about = "Scrambled, so nobody has the story spoiled by a search result. tools/world/scramble.ts opens it and shuts it again.";
  writeFileSync(to, `${JSON.stringify({ about, shut: shut(JSON.parse(readFileSync(from, "utf8"))) }, null, 2)}\n`);
  console.log(`wrote ${to}`);
} else {
  console.error("usage: scramble.ts open <file> | shut <plain.json> <file>");
  process.exit(1);
}
