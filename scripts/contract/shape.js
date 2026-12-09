// What a font file gives for a text: the glyphs after its rules have run, as a browser's shaper (HarfBuzz) would
// give them for one run of text. Part of scripts/contract/, so ilo sitelen has it with its copy of the folder: both
// apps check themselves against cases.json with it. It reads the file itself and needs nothing else.
//
//   const { shaper, ways } = require("./shape.js");
//   const font = shaper(arrayBuffer);
//   font.shape("pi(toki pona)")   -> glyph numbers; cases.json's "glyphs" gives each number's name
//
// It knows the kinds of rule a font made in sitelen mi has, and throws on any other: a single swap (1), one glyph to
// several (2), a ligature (4), a rule in its context given as coverages (6, format 3), an extension (7) and the swap
// that runs backwards (8). It follows HarfBuzz in what matters for these: lookups run in the order of their numbers,
// each over the whole text; a rule that matches takes its input whether it changes anything or not; and a character
// that is ignored by default (the zero width joiner, a variation selector) is stepped over where a rule looks for
// something else, as long as no rule has changed it. scripts/check-shape.js in sitelen mi runs every case through
// HarfBuzz itself and compares.
"use strict";

const ON = new Set(["ccmp", "locl", "rlig", "liga", "clig", "calt", "rclt"]); // the features a browser applies unasked
// Ignored by default, as Unicode says (the ranges that can turn up here).
const ignorable = (c) => c === 0xAD || c === 0x34F || c === 0x61C || (c >= 0x180B && c <= 0x180F) || (c >= 0x200B && c <= 0x200F) || (c >= 0x202A && c <= 0x202E)
  || (c >= 0x2060 && c <= 0x206F) || (c >= 0xFE00 && c <= 0xFE0F) || c === 0xFEFF || (c >= 0xE0000 && c <= 0xE0FFF);
const ZWNJ = 0x200C; // the one that is not stepped over inside a rule's own input, only around it

function shaper(buffer) {
  const view = new DataView(buffer instanceof ArrayBuffer ? buffer : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  const u16 = (o) => view.getUint16(o), u32 = (o) => view.getUint32(o), list = (o, n) => Array.from({ length: n }, (_, i) => u16(o + 2 * i));
  const tables = new Map();
  for (let i = 0, n = u16(4); i < n; i++) { const at = 12 + 16 * i; tables.set(String.fromCharCode(...list(at, 2).flatMap((v) => [v >> 8, v & 255])), u32(at + 8)); }

  // ---------- characters to glyphs ----------
  const cmap = new Map();
  {
    const at = tables.get("cmap"), subs = Array.from({ length: u16(at + 2) }, (_, i) => at + u32(at + 4 + 8 * i + 4));
    for (const s of [...new Set(subs)].sort((a, b) => u16(a) - u16(b))) { // format 4 first, then 12 over it
      if (u16(s) === 4) {
        const n = u16(s + 6) / 2, ends = s + 14, starts = ends + 2 * n + 2, deltas = starts + 2 * n, offs = deltas + 2 * n;
        for (let i = 0; i < n; i++) for (let c = u16(starts + 2 * i), end = u16(ends + 2 * i); c <= end && c < 0xFFFF; c++) {
          const off = u16(offs + 2 * i), g = off ? u16(offs + 2 * i + off + 2 * (c - u16(starts + 2 * i))) : c;
          if (g) cmap.set(c, (g + u16(deltas + 2 * i)) & 0xFFFF);
        }
      } else if (u16(s) === 12) {
        for (let i = 0, n = u32(s + 12); i < n; i++) { const g = s + 16 + 12 * i; for (let c = u32(g); c <= u32(g + 4); c++) cmap.set(c, u32(g + 8) + c - u32(g)); }
      }
    }
  }
  // A no-break space is drawn with the space where the font has none of its own, as a shaper does it.
  const glyphOf = (c) => cmap.get(c) ?? (c === 0xA0 ? cmap.get(0x20) : undefined) ?? 0;

  // ---------- the rules ----------
  const lookups = [], reached = new Set();
  if (tables.has("GSUB")) {
    const g = tables.get("GSUB"), features = g + u16(g + 6), ll = g + u16(g + 8);
    for (let i = 0, n = u16(features); i < n; i++) {
      const tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => view.getUint8(features + 2 + 6 * i + k))), f = features + u16(features + 2 + 6 * i + 4);
      if (ON.has(tag)) for (const l of list(f + 4, u16(f + 2))) reached.add(l);
    }
    const coverage = (o) => {
      const m = new Map();
      if (u16(o) === 1) list(o + 4, u16(o + 2)).forEach((gl, i) => m.set(gl, i));
      else for (let i = 0, n = u16(o + 2); i < n; i++) for (let gl = u16(o + 4 + 6 * i), end = u16(o + 6 + 6 * i), at = u16(o + 8 + 6 * i); gl <= end; gl++) m.set(gl, at++);
      return m;
    };
    const covers = (base, o, n) => list(o, n).map((c) => coverage(base + c));
    const subtable = (type, o) => {
      const fmt = u16(o);
      if (type === 7) return subtable(u16(o + 2), o + u32(o + 4));
      if (type === 1 && fmt === 1) { const d = view.getInt16(o + 4); return { type, cov: coverage(o + u16(o + 2)), to: (gl) => (gl + d) & 0xFFFF }; }
      if (type === 1 && fmt === 2) { const subs = list(o + 6, u16(o + 4)); return { type, cov: coverage(o + u16(o + 2)), to: (gl, i) => subs[i] }; }
      if (type === 2 && fmt === 1) return { type, cov: coverage(o + u16(o + 2)), seqs: list(o + 6, u16(o + 4)).map((s) => list(o + s + 2, u16(o + s))) };
      if (type === 4 && fmt === 1) return { type, cov: coverage(o + u16(o + 2)), sets: list(o + 6, u16(o + 4)).map((s) => list(o + s + 2, u16(o + s)).map((l) => ({ lig: u16(o + s + l), rest: list(o + s + l + 4, u16(o + s + l + 2) - 1) }))) };
      if (type === 6 && fmt === 3) {
        let at = o + 2;
        const take = () => { const n = u16(at), c = covers(o, at + 2, n); at += 2 + 2 * n; return c; };
        const back = take(), input = take(), ahead = take();
        return { type, cov: input[0], back, input, ahead, records: Array.from({ length: u16(at) }, (_, i) => ({ at: u16(at + 2 + 4 * i), lookup: u16(at + 4 + 4 * i) })) };
      }
      if (type === 8 && fmt === 1) {
        let at = o + 4;
        const take = () => { const n = u16(at), c = covers(o, at + 2, n); at += 2 + 2 * n; return c; };
        const back = take(), ahead = take(), subs = list(at + 2, u16(at));
        return { type, cov: coverage(o + u16(o + 2)), back, ahead, to: (gl, i) => subs[i] };
      }
      throw new Error("shape.js does not know a rule of kind " + type + ", format " + fmt);
    };
    for (const l of list(ll + 2, u16(ll))) {
      const o = ll + l, subs = list(o + 6, u16(o + 4)).map((s) => subtable(u16(o), o + s));
      if (u16(o + 2) & 0xFF0E) throw new Error("shape.js does not know a rule that passes glyphs over by their class");
      lookups.push({ type: subs.length ? subs[0].type : 0, subs });
    }
  }

  // ---------- running them ----------
  // The text is a list of { g, c, changed }: the glyph, the character it came from, and whether a rule has changed
  // it. A rule looks for its glyphs one after another, forwards or backwards, stepping over a character ignored by
  // default that is not the glyph it wants. context: is this what stands around the input, and not the input?
  const steps = (it, context) => ignorable(it.c) && !it.changed && (context || it.c !== ZWNJ);
  // Where each of covs is found from start in direction dir, or null.
  function find(buf, start, dir, covs, context) {
    const found = [];
    let i = start;
    for (const cov of covs) {
      for (;; i += dir) {
        if (i < 0 || i >= buf.length) return null;
        if (cov.has(buf[i].g)) break;
        if (!steps(buf[i], context)) return null;
      }
      found.push(i); i += dir;
    }
    return found;
  }
  // One rule tried at i. Gives one past what it took, or -1 if it does not match there.
  function tryAt(buf, sub, i) {
    const it = buf[i], at = sub.cov.get(it.g);
    if (at === undefined) return -1;
    if (sub.type === 1) { it.g = sub.to(it.g, at); it.changed = true; return i + 1; }
    if (sub.type === 2) { const seq = sub.seqs[at]; buf.splice(i, 1, ...seq.map((g) => ({ g, c: it.c, changed: true }))); return i + seq.length; }
    if (sub.type === 4) {
      for (const { lig, rest } of sub.sets[at]) {
        const found = find(buf, i + 1, 1, rest.map((g) => ({ has: (x) => x === g })), false);
        if (!found) continue;
        // What was stepped over stays, after the ligature.
        const taken = new Set(found), end = found.length ? found[found.length - 1] + 1 : i + 1, kept = buf.slice(i + 1, end).filter((_, k) => !taken.has(i + 1 + k));
        buf.splice(i, end - i, { g: lig, c: it.c, changed: true }, ...kept);
        return i + 1 + kept.length;
      }
      return -1;
    }
    if (sub.type === 6) {
      const input = find(buf, i + 1, 1, sub.input.slice(1), false);
      if (!input) return -1;
      const places = [i, ...input];
      let end = places[places.length - 1] + 1;
      if (!find(buf, i - 1, -1, sub.back, true) || !find(buf, end, 1, sub.ahead, true)) return -1;
      // The rules it names, each once at its place. A rule may make the text longer or shorter: the places after it move.
      let count = places.length;
      for (const r of sub.records) {
        if (r.at >= count) continue;
        const was = buf.length;
        if (once(buf, lookups[r.lookup], places[r.at]) < 0) continue;
        let delta = buf.length - was;
        if (!delta) continue;
        end += delta;
        if (end <= places[r.at]) { end = places[r.at]; break; }
        let next = r.at + 1;
        if (delta < 0) { delta = Math.max(delta, next - count); next -= delta; }
        places.splice(next + delta, 0, ...places.splice(next)); // moved by delta: room made, or places given up
        places.length = count + delta;
        next += delta; count += delta;
        for (let j = r.at + 1; j < next; j++) places[j] = places[j - 1] + 1;
        for (; next < count; next++) places[next] += delta;
      }
      return Math.max(end, i + 1);
    }
    throw new Error("a rule of kind " + sub.type + " inside another");
  }
  const once = (buf, lookup, i) => { for (const sub of lookup.subs) { const end = tryAt(buf, sub, i); if (end >= 0) return end; } return -1; };
  function run(buf, lookup) {
    if (lookup.type === 8) {
      for (let i = buf.length - 1; i >= 0; i--) for (const sub of lookup.subs) {
        const at = sub.cov.get(buf[i].g);
        if (at === undefined || !find(buf, i - 1, -1, sub.back, true) || !find(buf, i + 1, 1, sub.ahead, true)) continue;
        buf[i].g = sub.to(buf[i].g, at); buf[i].changed = true; break;
      }
      return;
    }
    for (let i = 0; i < buf.length;) { const end = once(buf, lookup, i); i = end < 0 ? i + 1 : end; }
  }
  // The glyphs for a text set as one run. hidden: give a character that is ignored by default, and that no rule
  // took, as the space, which is how HarfBuzz hands it back (it is not seen either way).
  function shape(text, hidden) {
    const buf = [...text].map((ch) => ({ g: glyphOf(ch.codePointAt(0)), c: ch.codePointAt(0), changed: false }));
    for (const l of [...reached].sort((a, b) => a - b)) run(buf, lookups[l]);
    return buf.map((it) => (hidden && ignorable(it.c) && !it.changed ? glyphOf(0x20) : it.g));
  }
  return { shape, has: (c) => cmap.has(c) };
}

// A browser does not always set a text as one run: it cuts where the script changes, and letters are of one script
// and the code points of sitelen pona of another. What is of no script (a space, a digit, a bracket, a comma) goes
// with what is before it, or with what follows if nothing is. These are the two ways a text may be set: whole, and
// cut like that. A text that mixes letters and code points is safe only if both give the same glyphs.
function ways(text) {
  const kind = (ch) => (/[A-Za-z]/.test(ch) ? 1 : ch.codePointAt(0) >= 0xE000 && !(ch.codePointAt(0) >= 0xFE00 && ch.codePointAt(0) <= 0xFE0F) ? 2 : 0);
  const chars = [...text], kinds = chars.map(kind), first = kinds.find((k) => k) || 0, runs = [];
  let last = first;
  chars.forEach((ch, i) => { const k = kinds[i] || last; if (i && k === last) runs[runs.length - 1] += ch; else runs.push(ch); last = k; });
  return runs.length > 1 ? [[text], runs] : [[text]];
}

module.exports = { shaper, ways };
