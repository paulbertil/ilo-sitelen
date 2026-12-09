// A font of your own, and above all one made in sitelen mi: is every word asked for where the font has it?
// Runs the app's own code (the blocks between // OWN-START and // OWN-END in index.html) on scripts/contract/, a copy
// of what sitelen mi says of its fonts (its scripts/contract.js writes it): words.json, every word with its code point
// or null, and a font made there. When sitelen mi changes a code point, its test fails until the folder is written
// again, and this one fails until the copy here is new and the app agrees with it.
// Usage: node scripts/test-own-font.mjs [path/to/index.html]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] || path.join(here, "..", "index.html");
const blocks = [...fs.readFileSync(file, "utf8").matchAll(/\/\/ OWN-START([\s\S]*?)\/\/ OWN-END/g)].map((m) => m[1]);
if (blocks.length !== 4) throw new Error("expected 4 OWN-START / OWN-END blocks in " + file + ", found " + blocks.length);
// What the blocks take from the rest of the page: the name of nasin nanpa's family, and where a font's file is kept.
const app = new Function(`"use strict"; const FONT = "NasinNanpa"; function ownData() {}\n${blocks.join("\n")}
  return { WORDS, AT, AFTER_KU, MI_LONG, FONTS, NOTE, ownFont, readFont, ownStale, ownOlder, spell, parseLine, isKnown, pastAlt };`)();
const { WORDS, AT, AFTER_KU, MI_LONG, FONTS, NOTE, ownFont, readFont, ownStale, ownOlder, spell, parseLine, isKnown, pastAlt } = app;

const contract = (n) => fs.readFileSync(path.join(here, "contract", n));
const bytes = (n) => { const b = contract(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const said = JSON.parse(contract("words.json"));

let fails = 0;
function t(name, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want), ok = a === b;
  if (!ok) fails++;
  console.log((ok ? "ok  " : "FAIL") + " " + name + (ok ? "" : `\n     got   ${a}\n     want  ${b}`));
}
const cp = (s) => [...s].map((c) => (c.codePointAt(0) > 0x7F ? "U+" + c.codePointAt(0).toString(16).toUpperCase() : c)).join(" ");
const ch = (w) => String.fromCodePoint(said.words[w]);
// The app with this font as the font of your own, as after it was added.
const use = (meta) => { const f = ownFont({ ...meta, v: "t" }); for (let i = FONTS.length; i--;) if (FONTS[i].own) FONTS.splice(i, 1); if (f) FONTS.push(f); return f; };
// What the font is handed for a text, piece by piece; null for a piece shown as letters.
const sent = (f, text) => parseLine(text, false).map((s) => (s.glyph ? spell(s, f) : null));

// 1. The table: the app's words and code points are sitelen mi's, word for word.
t("the words are sitelen mi's, in its order", [...WORDS], Object.keys(said.words));
t("every code point is sitelen mi's", [...WORDS].map((w) => (AT.has(w) ? AT.get(w).codePointAt(0) : null)), Object.values(said.words));
t("164 words have a code point, 17 have none", [AT.size, [...WORDS].filter((w) => !AT.has(w)).length], [164, 17]);
t("44 words come after ku", [AFTER_KU.size, AFTER_KU.has("pake"), AFTER_KU.has("ku")], [44, true, false]);
t("the words sitelen mi draws long", [...MI_LONG], said.long);

// 2. A font made in sitelen mi with every word drawn, pana1, kulijo1 and wile1, eight compounds, and one made and then
// cleared (pona-toki), which is not in the font. A segment that needs
// letters (a word without a code point, a variant) is in letters all through: the browser shapes letters and code points apart,
// and a long glyph, a name or a compound of both would fall into its pieces.
{
  const meta = await readFont(bytes("all.otf"), "all.otf"), f = use(meta);
  t("all.otf: read as made in sitelen mi, nothing past the chart", [meta.f, meta.off, meta.mi.words.length, [...meta.mi.vars].sort(), [...meta.mi.comps].sort()], [NOTE, false, 17, ["kulijo1", "pana1", "wile1"], ["kulijo+pona", "la-toki", "mi&sina", "pake-toki", "tawa-pona", "toki-pi", "toki-pona", "tomo-tawa"]]);
  t("all.otf: its rules are the ones sitelen mi has now", [meta.mi.rules, f.note.mi.rules, f.nameMarks], [said.rules, said.rules, true]);
  t("all.otf: no word is lacking", [...f.lacks], []);
  t("all.otf: a word on the chart is its code point, after ku too", [...WORDS].filter((w) => AT.has(w) && f.word(w) !== ch(w)), []);
  t("all.otf: a word without a code point is its letters", [...WORDS].filter((w) => !AT.has(w) && f.word(w) !== w), []);
  t("all.otf: kulijo nimisin", sent(f, "kulijo nimisin").map(cp), [cp("kulijo"), cp(ch("nimisin"))]);
  t("all.otf: a variant is typed, of a word up to ku too", sent(f, "pana1 kulijo1"), ["pana1", "kulijo1"]);
  t("all.otf: the mark after a word in letters is the font's", sent(f, "kulijo. pana1:").map(cp), [cp("kulijo\u{F199C}"), cp("pana1\u{F199D}")]);
  t("all.otf: kulijo1 is a word now, pana2 and toki1 are not", [isKnown("kulijo1"), isKnown("pana1"), isKnown("pana2"), isKnown("toki1")], [true, true, false, false]);
  t("all.otf: a variant makes no join", sent(f, "pana1-toki"), [null]);
  t("all.otf: a join of two words on the chart goes by code points, made or not", sent(f, "toki-pona toki+pona pake-toki pake+toki").map(cp), [cp(ch("toki") + "\u{F1995}" + ch("pona")), cp(ch("toki") + "\u{F1996}" + ch("pona")), cp(ch("pake") + "\u{F1995}" + ch("toki")), cp(ch("pake") + "\u{F1996}" + ch("toki"))]);
  t("all.otf: a join with a word without a code point is not taken, as in every font", [isKnown("kulijo+pona"), isKnown("pake-toki")], [false, true]);
  t("all.otf: a long glyph with a word in letters is typed whole", sent(f, "pi(kulijo nimisin) pi(toki kulijo1) wile(toki-pona kulijo)"), ["pi(kulijo\u00A0nimisin)", "pi(toki\u00A0kulijo1)", "wile(toki-pona\u00A0kulijo)"]);
  t("all.otf: a long glyph of words on the chart goes by code points", sent(f, "pi(toki pona) pi(pake nimisin)").map(cp), [cp(ch("pi") + "\u{F1997}" + ch("toki") + ch("pona") + "\u{F1998}"), cp(ch("pi") + "\u{F1997}" + ch("pake") + ch("nimisin") + "\u{F1998}")]);
  // A join the font has not got (never made, or cleared: Clear in sitelen mi keeps a compound under compounds with an
  // empty drawing, and leaves it out of the font) would stop the long glyph's line at its sign, with the rest outside
  // it. So in a long glyph it goes in as its words: the font is handed what it is for the same words with no join typed.
  t("all.otf: typed whole, a join not made or cleared goes in as its words", sent(f, "pi(kulijo toki+pona) pi(pona-toki kulijo)"), ["pi(kulijo\u00A0toki\u00A0pona)", "pi(pona\u00A0toki\u00A0kulijo)"]);
  t("all.otf: by code points too, and the long glyph keeps its characters", sent(f, "pi(toki+pona lili) (pona-toki lili) la").map(cp),
    [cp(ch("pi") + "\u{F1997}" + ch("toki") + ch("pona") + ch("lili") + "\u{F1998}"), cp("\u{F199A}" + ch("pona") + ch("toki") + ch("lili") + "\u{F199B}" + ch("la"))]);
  t("all.otf: with a join not made, the font is handed what the words alone are", sent(f, "pi(toki+pona lili) a(toki&pona) (toki+pona lili) la pi(toki-pona-lili) pi(lili pi(toki+pona)) pi(kulijo toki+pona) (kulijo toki+pona) la").map(cp),
    sent(f, "pi(toki pona lili) a(toki pona) (toki pona lili) la pi(toki pona lili) pi(lili pi(toki pona)) pi(kulijo toki pona) (kulijo toki pona) la").map(cp));
  t("all.otf: a join that was made stays in the long glyph, beside one that was not", sent(f, "pi(toki-pona lili) (lili pake-toki) la pi(toki-pona toki+pona)").map(cp),
    [cp(ch("pi") + "\u{F1997}" + ch("toki") + "\u{F1995}" + ch("pona") + ch("lili") + "\u{F1998}"), cp("\u{F199A}" + ch("lili") + ch("pake") + "\u{F1995}" + ch("toki") + "\u{F199B}" + ch("la")), cp(ch("pi") + "\u{F1997}" + ch("toki") + "\u{F1995}" + ch("pona") + ch("toki") + ch("pona") + "\u{F1998}")]);
  // a and n are long like pi, and so is the la that holds what stands before it, in a font with the reversed long
  // glyph's characters.
  t("all.otf: it has the reversed long glyph's characters", [0xF199A, 0xF199B].map((c) => f.marks.includes(c)), [true, true]);
  t("all.otf: a long a or n with a word in letters is typed whole", sent(f, "a(kulijo jami) n(kulijo pana1) a(pona kulijo)"), ["a(kulijo jami)", "n(kulijo pana1)", "a(pona kulijo)"]);
  t("all.otf: so is a la that holds such a word, with no space before la", sent(f, "(kulijo jami) la (toki kulijo1)la (toki-pona kulijo) la"), ["(kulijo jami)la", "(toki kulijo1)la", "(toki-pona kulijo)la"]);
  t("all.otf: of words on the chart they go by code points", sent(f, "a(toki pona) (toki pona) la").map(cp), [cp(ch("a") + "\u{F1997}" + ch("toki") + ch("pona") + "\u{F1998}"), cp("\u{F199A}" + ch("toki") + ch("pona") + "\u{F199B}" + ch("la"))]);
  t("all.otf: a join not made in a la typed whole goes in as its words", sent(f, "(kulijo toki+pona) la"), ["(kulijo\u00A0toki\u00A0pona)la"]);
  t("all.otf: the tap bubble's line: every head sitelen mi draws long, and la", [...MI_LONG].filter((h) => !f.lined({ head: h })).concat(f.lined({ head: "la", rev: true }) ? [] : ["la"]), []);
  // The same font without U+F199A and U+F199B, as one with no la drawn: a la typed whole would show its brackets, so
  // it is drawn as its words, letters kept apart. a, n and pi are long all the same.
  const nola = ownFont({ ...meta, has: meta.has.filter((c) => c !== 0xF199A && c !== 0xF199B), v: "t" });
  t("all.otf without U+F199A and U+F199B: la is drawn as its words, a, n and pi are typed whole", sent(nola, "(kulijo jami) la (toki pona) la a(kulijo jami) n(kulijo pana1) pi(kulijo jami)").map(cp), [cp("kulijo,jami" + ch("la")), cp(ch("toki") + ch("pona") + ch("la")), cp("a(kulijo\u00A0jami)"), cp("n(kulijo\u00A0pana1)"), cp("pi(kulijo\u00A0jami)")]);
  t("all.otf without U+F199A and U+F199B: the tap bubble has no line for la, and one for a, n and pi", [nola.lined({ head: "la", rev: true }), nola.lined({ head: "a" }), nola.lined({ head: "n" }), nola.lined({ head: "pi" })], [false, true, true, true]);
  t("all.otf: a name goes by code points, with a word after ku too", sent(f, "[pake su] [toki pona]").map(cp), [cp("\u{F1990}" + ch("pake") + ch("su") + "\u{F1991}"), cp("\u{F1990}" + ch("toki") + ch("pona") + "\u{F1991}")]);
  t("all.otf: a name with a word in letters is typed whole", sent(f, "[kulijo su]").map(cp), [cp("[kulijo\u00A0su]")]);
  // A variant stands in a name as it was typed, between spaces, and takes the name into letters like a word without a code point.
  t("all.otf: a name with a variant is typed whole, of a word up to ku too", sent(f, "[kulijo1 su] [pana1 su] [su kulijo1] [pana1]").map(cp), [cp("[kulijo1\u00A0su]"), cp("[pana1\u00A0su]"), cp("[su\u00A0kulijo1]"), cp("[pana1]")]);
  // Dots, colons and ticks in a name (rules 2): by code points the commas stay commas, straight after the word they
  // are the ticks of, and the dot and the colon are the font's own; with a word in letters the name is typed whole.
  t("all.otf: a name with ticks and dots goes by code points", sent(f, "[nasa,,, olin, pini. esun,,] [toki: pona..]").map(cp), [cp("\u{F1990}" + ch("nasa") + ",,," + ch("olin") + "," + ch("pini") + "\u{F199C}" + ch("esun") + ",," + "\u{F1991}"), cp("\u{F1990}" + ch("toki") + "\u{F199D}" + ch("pona") + "\u{F199C}\u{F199C}" + "\u{F1991}")]);
  t("all.otf: with a word in letters or a variant it is typed whole, a no-break space between two words only", sent(f, "[kulijo,, su. pona] [pana1, toki]").map(cp), [cp("[kulijo,,su.pona]"), cp("[pana1,toki]")]);
  t("all.otf: run together or spaced, the name is the same", [sent(f, "[toki,pona.]"), sent(f, "[toki ,  pona .]")], [sent(f, "[toki, pona.]"), sent(f, "[toki, pona.]")]);
  t("all.otf: ticks that are no word's, or more than eight, leave the name as letters", sent(f, "[,toki] [toki.,] [toki,,,,,,,,,] [.] [,]"), [null, null, null, null, null]);
  // A font made before sitelen mi framed them says rules 1, or nothing: such a name stays letters, as in every other font.
  const before = ownFont({ ...meta, mi: { ...meta.mi, rules: 1 }, v: "t" }), unsaid = ownFont({ ...meta, mi: { words: meta.mi.words, vars: meta.mi.vars, comps: meta.mi.comps }, v: "t" });
  t("all.otf with rules 1, or with none said: no ticks or dots in a name, a plain name as ever", [before.nameMarks, unsaid.nameMarks, sent(before, "[pona,,] [toki. pona]"), sent(unsaid, "[pona,,]"), sent(before, "[toki pona]").map(cp)], [false, false, [null, null], [null], [cp("\u{F1990}" + ch("toki") + ch("pona") + "\u{F1991}")]]);
  t("all.otf: a variant the font has not got, or one run into the next word, leaves the name as letters", sent(f, "[pana2 su] [toki1 su] [kulijo1su]"), [null, null, null]);
  // A space would cut the text in two on a canvas, where Chrome shapes word by word: a no-break space goes between.
  t("all.otf: nothing typed whole holds a space", sent(f, "pi(kulijo nimisin jami) [kulijo su po] wile(kulijo) (kulijo jami) la a(kulijo jami)").filter((x) => / /.test(x)), []);
  // nasin nanpa is not handed a variant it does not have: it would draw the word and a digit.
  const seg = (s) => parseLine(s, false)[0];
  t("nasin nanpa: kulijo1 is past its alternates, pana1 and ni8 are not", [pastAlt(seg("kulijo1")), pastAlt(seg("pana1")), pastAlt(seg("ni8")), pastAlt(seg("wile1(pona)")), pastAlt(seg("pi(kulijo1)"))], [true, false, false, false, true]);
  // A name holds its words run together, [janmute1]: an alternate after another word is still nasin nanpa's own.
  t("nasin nanpa: a name goes to it whatever alternate it holds", ["[jan mute1]", "[mi a2]", "[pona ni3]", "[jan 2]", "[mute1 jan]", "[ni3]", "[janmute1]"].map((s) => pastAlt(seg(s))), [false, false, false, false, false, false, false]);
  // A word that holds nothing, a space and a bracket: the bracket starts a run of its own, which la ends.
  t("all.otf: a la phrase after a word is long all the same", [sent(f, "mi (toki pona) la").map(cp), sent(f, "taso (toki) la mi").map(cp), sent(f, "pi (toki pona)").map(cp)], [[cp(ch("mi")), cp("\u{F199A}" + ch("toki") + ch("pona") + "\u{F199B}" + ch("la"))], [cp(ch("taso")), cp("\u{F199A}" + ch("toki") + "\u{F199B}" + ch("la")), cp(ch("mi"))], [cp(ch("pi") + "\u{F1997}" + ch("toki") + ch("pona") + "\u{F1998}")]]);
  // The note kept of it gives the same font back.
  const again = ownFont(JSON.parse(JSON.stringify(f.note)));
  t("all.otf: the note kept of it reads back as the same font", [ownStale(f.note), [...again.lacks], sent(again, "kulijo1 pana1 nimisin pake-toki")], [false, [], sent(f, "kulijo1 pana1 nimisin pake-toki")]);
}

// 4. A font from elsewhere (no SLMI): by code point alone.
{
  const points = (list) => list.map((c) => (typeof c === "number" ? c : said.words[c]));
  const chart = use({ f: NOTE, name: "x", has: points(["toki", "pake", "nimisin", "wa", "yupekosi"]), off: false });
  t("another font, on the chart: words at their chart code points", sent(chart, "toki pake nimisin wa yupekosi").map(cp), ["toki", "pake", "nimisin", "wa", "yupekosi"].map((w) => cp(ch(w))));
  t("another font, on the chart: no word without a code point, no variant", [sent(chart, "kulijo jami"), sent(chart, "pana1"), isKnown("toki1")], [[null, null], [null], false]);
  // A glyph past the chart: the font numbers the words after ku its own way, as nasin nanpa 5.0.0-beta.3 does.
  const own = use({ f: NOTE, name: "x", has: points(["toki", "pake", "su", "nimisin", "wa", "te", "yupekosi"]), off: true });
  t("another font, past the chart: after ku only pake to su", sent(own, "toki pake su nimisin wa te yupekosi").map((x) => x && cp(x)), [cp(ch("toki")), cp(ch("pake")), cp(ch("su")), null, null, null, null]);
  // The same from a file: all.otf with its SLMI table's tag spoiled is a font from elsewhere, on the chart.
  const buf = bytes("all.otf"), d = new DataView(buf), u = new Uint8Array(buf);
  for (let i = 0, n = d.getUint16(4); i < n; i++) if (String.fromCharCode(...u.subarray(12 + i * 16, 16 + i * 16)) === "SLMI") u[12 + i * 16 + 3] = 88;
  const meta = await readFont(buf, "x.otf"), f = use(meta);
  t("all.otf without its table: 164 words by code point, 17 lacking", [meta.mi === undefined, meta.off, f.lacks.size, sent(f, "nimisin kulijo pana1").map((x) => x && cp(x))], [true, false, 17, [cp(ch("nimisin")), null, null]]);
  // Nothing says which joins such a font has, so a long glyph is handed to it whole, whatever join it holds.
  t("all.otf without its table: a long glyph keeps any join", sent(f, "pi(toki+pona lili)").map(cp), [cp(ch("pi") + "\u{F1997}" + ch("toki") + "\u{F1996}" + ch("pona") + ch("lili") + "\u{F1998}")]);
}

// 5. A note kept from before: only the words up to ku are taken from it, until the file is read again.
{
  const before = { name: "x", v: "t", has: [said.words.toki, said.words.pona, 0xF19AD, 0xF19B2, 0xF19BB, 0xF1990, 0xF1991, 0x200D] };
  const f = ownFont(ownOlder(before));
  t("an old note is stale, a new one is not", [ownStale(before), ownStale({ ...before, f: NOTE }), ownStale(null)], [true, false, false]);
  // A note in form 2 lacks only the rules: it keeps what it has until the file is read again.
  const two = { f: 2, name: "x", v: "t", has: [said.words.toki, said.words.nimisin, 0xF1990, 0xF1991], off: false, mi: { words: ["kulijo"], vars: [], comps: [] } }, kept = ownFont(ownOlder(two));
  t("a note in form 2 is stale, keeps its words and has no ticks yet", [ownStale(two), [...WORDS].filter((w) => !kept.lacks.has(w)), kept.nameMarks, kept.note.f], [true, ["toki", "kulijo", "nimisin"].sort((a, b) => [...WORDS].indexOf(a) - [...WORDS].indexOf(b)), false, NOTE]);
  t("an old note: the words up to ku and the marks", [[...WORDS].filter((w) => !f.lacks.has(w)), f.marks, !!f.cart], [["pona", "toki"], [0x200D, 0xF1990, 0xF1991], true]);
}

for (let i = FONTS.length; i--;) if (FONTS[i].own) FONTS.splice(i, 1);
console.log(fails ? `\n${fails} failed` : "\nall ok");
process.exit(fails ? 1 : 0);
