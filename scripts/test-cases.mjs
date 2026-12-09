// Does ilo sitelen draw with a font made in sitelen mi what that font draws for the same typing?
// scripts/contract/ is a copy of the folder sitelen mi writes (its scripts/contract.js): fonts made there, and in
// cases.json a few hundred texts with the glyphs each font gives for them. sitelen mi holds its own preview against
// the same file. Here every case that is typed is read and spelled by the app's own code (the blocks between
// // OWN-START and // OWN-END in index.html) for the font as a font of your own; what the app would hand the font is
// set in the font (contract/shape.js), and the glyphs are compared, the ones that draw nothing left out.
//   - A case that is the notation as it is meant has to come out as the font draws it. A piece may be shown as
//     letters where the font itself shows letters (a word it has not got). Where ilo sitelen knowingly does
//     otherwise, the case is in KNOWN below with the reason; one that is there without need fails too.
//   - A case marked odd in the file is typing that is off (a space too many, a bracket not closed, a join never
//     made). ilo sitelen reads those more kindly than a font can, so they are only counted.
//   - Nothing the app hands the font may depend on how a browser cuts a text into runs (contract/shape.js, ways).
// The cases given by code point are not typed, and are sitelen mi's to keep.
// Usage: node scripts/test-cases.mjs [path/to/index.html]     (-v lists every odd case that comes out otherwise)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), loud = args.includes("-v");
const file = args.find((a) => a !== "-v") || path.join(here, "..", "index.html");
const { shaper, ways } = createRequire(import.meta.url)("./contract/shape.js");
const blocks = [...fs.readFileSync(file, "utf8").matchAll(/\/\/ OWN-START([\s\S]*?)\/\/ OWN-END/g)].map((m) => m[1]);
if (blocks.length !== 4) throw new Error("expected 4 OWN-START / OWN-END blocks in " + file + ", found " + blocks.length);
const { FONTS, ownFont, readFont, spell, parseLine } = new Function(`"use strict"; const FONT = "NasinNanpa"; function ownData() {}\n${blocks.join("\n")}
  return { FONTS, ownFont, readFont, spell, parseLine };`)();

// Where ilo sitelen does not draw a case of the notation as the font does, and why.
const NO_JOIN_17 = "a join with one of the 17 words without a code point is not taken, for any font";
const NO_JOIN_IN_NAME = "a name holds words and variants, no joins, for any font";
const KNOWN = {
  "all.otf": { "kulijo+pona": NO_JOIN_17, "[toki-pona]": NO_JOIN_IN_NAME, "[toki-pona mi]": NO_JOIN_IN_NAME, "[toki-pona,,]": NO_JOIN_IN_NAME },
  "part.otf": { "[toki-pona,, ike]": NO_JOIN_IN_NAME },
};

const said = JSON.parse(fs.readFileSync(path.join(here, "contract", "cases.json"), "utf8"));
const bytes = (n) => { const b = fs.readFileSync(path.join(here, "contract", n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const letters = (name) => /^[a-z]$/.test(name) || name === ".notdef" || ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].includes(name);
const fails = [], count = { plain: 0, known: 0, odd: 0, kind: 0 };
for (const name of Object.keys(said.fonts)) {
  const f = ownFont({ ...(await readFont(bytes(name), name)), v: "t" });
  for (let i = FONTS.length; i--;) if (FONTS[i].own) FONTS.splice(i, 1);
  FONTS.push(f);
  const font = shaper(bytes(name)), names = said.fonts[name].names, blank = new Set(said.fonts[name].blank), known = { ...KNOWN[name] };
  const drawn = (list) => list.filter((n) => !blank.has(n));
  for (const g of said.groups) if (g.font === name) for (const c of g.cases) {
    if (c.as) continue;
    const want = drawn(c.glyphs.split(" ")), segs = parseLine(c.text, false), sent = segs.map((s) => (s.glyph ? spell(s, f) : null));
    const set = sent.map((t) => (t == null ? null : ways(t).map((runs) => drawn(runs.flatMap((r) => font.shape(r).map((i) => names[i]))).join(" "))));
    const where = `${name}  ${JSON.stringify(c.text)}`, shown = segs.map((s, i) => (sent[i] == null ? "letters: " + s.t : set[i][0])).join(" | ");
    if (set.some((w) => w && new Set(w).size > 1)) { fails.push(`${where}\n    what is handed over is drawn one way set whole and another cut where letters meet code points: ${JSON.stringify(set)}`); continue; }
    const same = set.every((w) => w) && set.map((w) => w[0]).filter(Boolean).join(" ") === want.join(" ");
    const asLetters = set.some((w) => !w) && want.some(letters);
    if (c.odd) { count.odd++; if (!same) { count.kind++; if (loud) console.log(`odd  ${where}\n       the font: ${want.join(" ")}\n       here:     ${shown}`); } continue; }
    if (known[c.text]) {
      count.known++;
      if (same) fails.push(`${where}\n    is in KNOWN (${known[c.text]}) and comes out as the font draws it: take it off the list`);
      delete known[c.text]; continue;
    }
    count.plain++;
    if (!same && !asLetters) fails.push(`${where}\n    the font: ${want.join(" ")}\n    here:     ${shown}`);
  }
  for (const t of Object.keys(known)) fails.push(`${name}  ${JSON.stringify(t)} is in KNOWN and is not a case of the notation in cases.json`);
}
for (let i = FONTS.length; i--;) if (FONTS[i].own) FONTS.splice(i, 1);
for (const f of fails) console.log("FAIL " + f);
console.log(`${fails.length ? "\n" + fails.length + " failed" : "all ok"}: ${count.plain} cases of the notation drawn as the font draws them, ${count.known} known to differ, ${count.odd} odd ones of which ${count.kind} are read more kindly`);
process.exit(fails.length ? 1 : 0);
