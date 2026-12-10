// ilo sitelen, beta: one box. Settings → One box swaps the message box and the preview for a single box where what
// you type turns into sitelen pona in place. index.html loads this file only when the switch is on.
//
// How it works: the box is a contenteditable whose text is always the plain toki pona you typed. Each word sits in a
// span; in nasin nanpa a span in the font shows the word as its glyph (the font's ligatures do the converting), so the
// caret, the selection and copy all work on the letters. Every edit is applied to a string and the box is redrawn
// from it. The hidden textarea stays the app's source of truth, so Copy, Recents and the cheat sheet work unchanged.
//
// Nothing on the page is touched before the checks below pass: where the box cannot work, the app stays as it is.
(() => {
  "use strict";
  const app = window.__app;
  const probeEl = document.createElement("div");
  try { probeEl.contentEditable = "plaintext-only"; } catch {} // browsers without it throw here; "true" does for them
  if (!app || !("onbeforeinput" in probeEl) || !window.InputEvent || !("getTargetRanges" in InputEvent.prototype)) return;

  const { parseLine, state, store, textEl, gloss, bare, runFor, below, above, setGlyphs, markTyping, WORDS, LEAD, FONT } = app;
  const root = document.documentElement;
  let letters = store.get("onebox-letters", "0") === "1"; // each word's letters under its glyph, or glyphs only

  // ---------- the box ----------
  const mk = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const shell = mk("div", "ed-shell"), ed = mk("div", "ed"), pop = mk("div", "ed-pop");
  const label = document.querySelector('label[for="text"]');
  ed.id = "ed";
  ed.contentEditable = probeEl.contentEditable === "plaintext-only" ? "plaintext-only" : "true";
  label.id ||= "text-label";
  for (const [k, v] of Object.entries({ role: "textbox", "aria-multiline": "true", "aria-labelledby": label.id, "aria-placeholder": textEl.placeholder,
    autocapitalize: "off", autocorrect: "off", spellcheck: "false", translate: "no" })) ed.setAttribute(k, v);
  ed.dataset.placeholder = textEl.placeholder;
  pop.hidden = true; pop.setAttribute("aria-hidden", "true");
  // The settings chip and the send chips move from the preview frame to a row under the box; the preview section goes,
  // and a Preview chip in that row opens the image in a card instead.
  // The grip moves into the box's corner as a copy, which leaves the textarea's listeners behind.
  const bar = mk("div", "ed-bar"), oldGrip = document.getElementById("grip"), grip = oldGrip.cloneNode(true);
  oldGrip.remove();
  // Undo, beside the settings chip, shown while there is a step to take back. A phone has no Ctrl+Z, and its own undo
  // (a shake, the three-finger swipe) never fires here: the box's edits are the script's, so the phone has none to undo.
  const undoEl = mk("button", "opts-btn ed-undo"), barLeft = mk("div", "ed-bar-left");
  undoEl.type = "button"; undoEl.hidden = true; undoEl.title = "Undo"; undoEl.setAttribute("aria-label", "Undo");
  undoEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  // Preview, right after Copy: the box shows the glyphs, not the image that is sent, so this opens the image
  // itself, with its size, colors and lines, in a card (the app's, in index.html). The chip is in the page; this file
  // shows it, so a page served with an older copy of this file, which brings a chip of its own, does not show two.
  document.getElementById("peek-open")?.classList.add("on");
  barLeft.append(document.getElementById("opts-btn"), undoEl);
  bar.append(barLeft, document.querySelector(".actions"));
  const tip = mk("div", "wpop"); // the app's own bubble for a tapped glyph: the glyph big, the word, its meaning
  tip.setAttribute("aria-hidden", "true");
  // Both bubbles hang on the field, not the box: the box is its own stacking context, and the "Your message" label
  // on its top border would paint over a bubble above the first row.
  const host = document.querySelector(".field");
  shell.append(ed, grip);
  host.append(pop, tip);
  document.querySelector(".box").append(shell, bar);
  document.getElementById("stage").parentElement.hidden = true;
  // The textarea stays in the page as the app's store, out of reach: one "Your message" field, not two.
  textEl.tabIndex = -1; textEl.inert = true; textEl.setAttribute("aria-hidden", "true");
  label.addEventListener("click", (e) => { e.preventDefault(); ed.focus(); });
  for (const li of document.querySelectorAll("li")) if (li.textContent.startsWith("Tap a glyph in the preview")) li.textContent = "Tap a glyph to see which word it is.";
  root.classList.add("onebox");
  root.classList.toggle("onebox-letters", letters);

  // ---------- model ----------
  const valueDesc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  const nativeSel = HTMLTextAreaElement.prototype.setSelectionRange;
  let text = valueDesc.get.call(textEl);
  let selA = text.length, selB = text.length; // anchor and focus, as offsets into text
  let focused = false, composing = false, pointerDown = false;
  let segs = [], lastKey = "", lastLook = "";
  let tapped = null; // where the tapped word starts in the text, while its bubble is up
  let undo = [], redo = [], lastPush = 0;

  // The app sets the textarea itself (Recents, New, the cheat sheet): follow it. Another note's text starts with no
  // steps to take back. A tap on a cheat-sheet tile is an edit of this text: the app says so first (__onebox.edit,
  // below), and then the write is one more step, with the caret where the app puts it.
  let appEdit = null;
  Object.defineProperty(textEl, "value", {
    configurable: true,
    get() { return valueDesc.get.call(textEl); },
    set(v) {
      const edit = appEdit;
      appEdit = null;
      valueDesc.set.call(textEl, v);
      if (v === text) return;
      if (edit) remember(" "); else undo = [];
      redo = []; lastPush = 0; tapped = null; text = v; // lastPush: typing right after this is a step of its own
      [selA, selB] = edit && edit.sel ? edit.sel.map((o) => Math.min(o, text.length)) : [text.length, text.length];
      draw();
    },
  });
  textEl.focus = (o) => ed.focus(o);
  textEl.setSelectionRange = (a, b) => { nativeSel.call(textEl, a, b); selA = a; selB = b; draw(); };

  // Each segment gets its run: how the chosen font draws it, or that it cannot (run.letters). A font still on its way
  // draws nothing yet, so everything is letters until look() sees it has arrived.
  const PROBE = parseLine("toki", false)[0];
  const look = () => [state.font, state.names, runFor(PROBE, 1, state.font).letters ? 0 : 1].join("|");
  function parse() {
    segs = [];
    let base = 0;
    for (const line of text.split("\n")) {
      for (const s of parseLine(line, state.names, base)) { s.run = runFor(s, 1, state.font); segs.push(s); }
      base += line.length + 1;
    }
  }
  const live = () => focused && selA === selB;
  const touching = () => (live() ? segs.findIndex((s) => s.from <= selA && selA <= s.to) : -1);
  const key = () => [letters, touching()].join("|");

  // build() makes the nodes, and they depend on the text and the font alone; paint() sets the classes, which depend on
  // where the caret is. A caret move only repaints, so the nodes a phone's selection handles and loupe hold on to stay
  // in place.
  let spans = []; // the span of each seg, by its index in segs
  function build() {
    const frag = document.createDocumentFragment();
    let pos = 0;
    spans = [];
    segs.forEach((s, i) => {
      if (s.from < pos) return;
      if (s.from > pos) frag.append(text.slice(pos, s.from));
      const src = text.slice(s.from, s.to), span = mk("span"), r = s.run;
      span.dataset.from = s.from;
      span.textContent = src;
      if (!s.glyph || r.letters) span.dataset.k = s.glyph ? "lacks" : "bad"; // not toki pona, or a word the font has no glyph for
      else {
        // Another font than nasin nanpa draws the segment spelled its own way, scaled and shifted to sit like nasin nanpa.
        if (r.family !== FONT) { span.style.setProperty("--gf", JSON.stringify(r.family)); span.style.setProperty("--gk", r.k); span.style.setProperty("--gd", ((letters ? r.box : r.line) ?? r.dy) / r.k + "em"); }
        if (letters) {
          span.dataset.k = "cell"; span.dataset.g = r.text;
          // A glyph that reaches low, like the low line of a long glyph in seli kiwen, gets room over its letters. The
          // slot ends 0.6 of the glyph size below its middle, and the room keeps the ink 0.1 clear of that end, so it
          // starts at 0.5 and grows from nothing. nasin nanpa's own glyphs stay inside the slot and are not measured.
          const low = r.family === FONT || typeof below !== "function" ? 0 : below(r) - 0.5;
          if (low > 0) span.style.setProperty("--go", `calc(var(--gs) * ${low.toFixed(3)})`);
        }
        else if (r.family === FONT && r.text === src) span.dataset.k = "g"; // the typed letters are the glyph
        else {
          // Drawn differently from how it is typed (a name, a long glyph, a dropped comma, any word in another font):
          // the drawing goes beside the letters, which sit in a child that is given no size while the drawing shows.
          span.dataset.k = "rep"; span.dataset.g = r.text;
          const inner = mk("span", "src"); inner.textContent = src; span.replaceChildren(inner);
          // A drawing that reaches past its row, like a name in a font of your own with its tall frame and the ticks
          // under it, gets room, or it runs into the row above or below. A row ends 0.725 of the glyph size from its
          // middle (its line height is 1.45), and the room keeps the ink 0.1 clear of that end, so it starts at 0.625
          // and grows from nothing. It goes on both sides, as much as the side that reaches furthest needs.
          const over = r.family === FONT || typeof below !== "function" || typeof above !== "function" ? 0 : Math.max(below(r), above(r)) - 0.625;
          if (over > 0) span.style.setProperty("--ro", `calc(var(--gs) * ${over.toFixed(3)})`);
        }
      }
      spans[i] = span;
      frag.append(span);
      pos = s.to;
    });
    if (pos < text.length) frag.append(text.slice(pos));
    if (text.endsWith("\n")) { const br = mk("br"); br.dataset.s = "1"; frag.append(br); }
    ed.replaceChildren(frag);
    paint();
  }
  function paint() {
    const at = touching();
    spans.forEach((span, i) => {
      const cur = i === at, k = span.dataset.k;
      let c;
      if (letters) c = "cell" + (k === "cell" ? "" : " " + k) + (cur ? " cur" : "");
      else if (k === "bad" || k === "lacks") c = "w " + k + (cur ? " typing" : "");
      else if (k === "rep") c = cur ? "w open cur" : "g rep"; // at the caret it opens into its letters
      else c = "g" + (cur ? " cur" : "");
      if (span.className !== c) span.className = c;
    });
  }

  // ---------- offsets in the text <-> places in the DOM ----------
  function offsetOf(node, off) {
    const r = document.createRange();
    r.setStart(ed, 0); r.setEnd(node, off);
    return r.toString().length;
  }
  function locate(o) {
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    let n, acc = 0, last = null;
    while ((n = w.nextNode())) {
      const len = n.data.length;
      if (o < acc + len) return [n, o - acc];
      if (o === acc + len && !n.data.endsWith("\n")) return [n, len];
      acc += len; last = n;
    }
    return last ? [last, last.data.length] : [ed, 0];
  }
  function placeSel() {
    const [n1, o1] = locate(selA), [n2, o2] = selA === selB ? [n1, o1] : locate(selB);
    getSelection().setBaseAndExtent(n1, o1, n2, o2);
  }
  function readSel() {
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode)) return false;
    selA = offsetOf(s.anchorNode, s.anchorOffset); selB = offsetOf(s.focusNode, s.focusOffset);
    return true;
  }

  function draw() {
    const top = ed.scrollTop;
    parse(); build();
    ed.scrollTop = top;
    lastKey = key(); lastLook = look();
    undoEl.hidden = !undo.length;
    if (focused && document.activeElement === ed) placeSel();
    placePop();
  }
  // Tap a glyph: the bubble the preview had, over the glyph in the box. A second tap, a tap elsewhere or any key clears it.
  function placeTip() {
    const s = tapped == null ? null : segs.find((x) => x.from === tapped), at = s && ed.querySelector('[data-from="' + tapped + '"]');
    const r = at && at.getBoundingClientRect(), b = ed.getBoundingClientRect();
    if (!at || r.bottom < b.top + 4 || r.top > b.bottom - 4) { tip.classList.remove("show"); return; }
    const raw = text.slice(s.from, s.to), typed = s.t[0] === "[" || s.long ? raw : bare(raw.replace(LEAD, ""));
    const part = (cls, t) => { const n = mk("span", cls); n.textContent = t; return n; };
    const glyph = mk("span", "wpop-glyph"), drawn = s.glyph && !runFor(s, 1, state.font).letters; // in letters: the word says them
    if (drawn) setGlyphs(glyph, s.t, [s]);
    tip.replaceChildren(
      ...(drawn ? [glyph] : []),
      part("wpop-word", s.glyph && !s.name && !s.long && s.t[0] !== "[" ? bare(s.t) || s.t : s.t[0] === "[" && !s.name ? spaced(s.t) : typed),
      part("wpop-meaning", gloss(s)));
    tip.className = "wpop show" + (s.t[0] === "[" || s.long || !drawn ? " wide" : "");
    const sh = host.getBoundingClientRect(), pw = tip.offsetWidth;
    tip.style.left = Math.max(6, Math.min(r.left + r.width / 2 - sh.left - pw / 2, host.clientWidth - 6 - pw)) + "px";
    tip.style.top = r.top - sh.top - tip.offsetHeight - 8 + "px";
  }
  // A cartouche typed without spaces, [pilinesun], is shown in the bubble word by word, [pilin esun]: the longest word
  // at each place, as the font reads it, with its number and syllable ticks kept on it.
  function spaced(t) {
    const inner = t.replace(/^\[|\].*$/g, ""), out = [];
    for (let i = 0; i < inner.length;) {
      let n = Math.min(16, inner.length - i);
      while (n > 0 && !WORDS.has(inner.slice(i, i + n))) n--;
      const m = /^[1-8]?,*/.exec(inner.slice(i + n))[0].length;
      if (n) out.push(inner.slice(i, i + n + m)); else if (out.length) out[out.length - 1] += inner[i]; else out.push(inner[i]);
      i += n ? n + m : 1;
    }
    return "[" + out.join(" ") + "]" + t.replace(/^[^\]]*\]?/, "");
  }
  function setTap(from) { tapped = from; placePop(); }
  // Read at pointerdown and acted on at pointerup (below), once the caret has landed.
  let downFrom = null;
  ed.addEventListener("pointerdown", (e) => { const sp = e.target.closest?.("span[data-from]"); downFrom = sp ? +sp.dataset.from : null; });
  const tapEnd = () => setTap(downFrom != null && getSelection().isCollapsed && downFrom !== tapped ? downFrom : null);
  ed.addEventListener("keydown", () => { if (tapped != null) setTap(null); });
  addEventListener("pointerdown", (e) => { if (tapped != null && !ed.contains(e.target)) setTap(null); });
  // The caret moved: repaint when that changes which word is shown as letters. The nodes stay. The app's notice under
  // the box leaves out the word at the caret, so it is told too.
  function refresh() { const k = key(); if (k !== lastKey) { paint(); lastKey = k; } placePop(); markTyping(); }

  // Glyphs only: the letters of the glyph at the caret, in a bubble over it, with the caret's place marked.
  function placePop() {
    placeTip();
    const cur = !letters && live() && tapped == null ? ed.querySelector(".g.cur:not(.rep)") : null;
    pop.hidden = !cur;
    if (!cur) return;
    { const c = cur.getBoundingClientRect(), b = ed.getBoundingClientRect(); if (c.bottom < b.top + 4 || c.top > b.bottom - 4) { pop.hidden = true; return; } }
    const src = cur.textContent, k = Math.max(0, Math.min(src.length, selA - +cur.dataset.from));
    pop.replaceChildren(src.slice(0, k), mk("i"), src.slice(k));
    const r = cur.getBoundingClientRect(), s = host.getBoundingClientRect(), half = pop.offsetWidth / 2 + 6;
    pop.style.left = Math.max(half, Math.min(s.width - half, r.left + r.width / 2 - s.left)) + "px";
    pop.style.top = r.top - s.top - pop.offsetHeight - 8 + "px";
  }

  // ---------- editing ----------
  function pushOut() {
    valueDesc.set.call(textEl, text);
    try { nativeSel.call(textEl, Math.min(selA, selB), Math.max(selA, selB)); } catch {}
    textEl.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function remember(ins, a = selA, b = selB) {
    const now = Date.now();
    if (now - lastPush > 700 || /\s/.test(ins || " ")) { undo.push([text, a, b]); if (undo.length > 200) undo.shift(); }
    lastPush = now; redo = [];
  }
  function apply(a, b, ins) {
    remember(ins);
    tapped = null;
    text = text.slice(0, a) + ins + text.slice(b);
    selA = selB = a + ins.length;
    draw(); reveal(); pushOut();
  }
  // Keep the caret in view after an edit. The edits are made by this script, so the browser does not scroll to the
  // caret itself. A box with a set height scrolls inside; then the page scrolls, to between the top bar and the
  // bottom of what can be seen (the visual viewport, which a phone's keyboard shortens).
  const topbar = document.querySelector(".topbar");
  function caretRect() {
    const s = getSelection(), n = s.focusNode, o = s.focusOffset, r = document.createRange();
    r.setStart(n, o); r.collapse(true);
    let c = r.getClientRects()[0];
    // A collapsed range may have no box of its own (on an empty line, or at a line's start in some browsers): the
    // character after it stands in, or the one before. After the text's last line break that is the empty last line,
    // which the closing <br> holds open.
    if (!c && n.nodeType === 3 && o < n.data.length) { r.setEnd(n, o + 1); c = r.getClientRects()[0]; }
    if (!c && n.nodeType === 3 && o > 0 && n.data[o - 1] === "\n") c = ed.querySelector("br[data-s]")?.getBoundingClientRect();
    if (!c && n.nodeType === 3 && o > 0) { r.setStart(n, o - 1); r.setEnd(n, o); const all = r.getClientRects(); c = all[all.length - 1]; }
    return c || (n.nodeType === 1 ? n : n.parentElement).getBoundingClientRect();
  }
  function reveal() {
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.focusNode)) return;
    if (ed.style.height) {
      const r = caretRect(), b = ed.getBoundingClientRect();
      if (r.bottom > b.bottom - 10) ed.scrollTop += r.bottom - b.bottom + 10;
      else if (r.top < b.top + 10) ed.scrollTop -= b.top + 10 - r.top;
    }
    const r = caretRect(), vv = window.visualViewport;
    const top = Math.max(vv ? vv.offsetTop : 0, topbar ? topbar.getBoundingClientRect().bottom : 0) + 10;
    const bottom = (vv ? vv.offsetTop + vv.height : innerHeight) - 10;
    if (r.bottom > bottom) scrollBy(0, r.bottom - bottom);
    else if (r.top < top) scrollBy(0, r.top - top);
    placePop();
  }

  // ---------- the grip: the box grows with the text until you pull it; then it keeps that height and scrolls ----------
  {
    const MIN = 104, maxH = () => Math.max(MIN, Math.round(innerHeight * 0.7));
    const setH = (h) => {
      h = Math.max(MIN, Math.min(maxH(), Math.round(h)));
      ed.style.height = h + "px";
      grip.setAttribute("aria-valuenow", h); grip.setAttribute("aria-valuemax", maxH());
      placePop();
    };
    const keep = () => store.set("onebox-h", parseInt(ed.style.height)); // saved when a pull ends, not with every move
    let from = null;
    const saved = +store.get("onebox-h", 0) || 0;
    if (saved) setH(saved);
    grip.addEventListener("pointerdown", (e) => { from = { y: e.clientY, h: ed.offsetHeight }; grip.setPointerCapture(e.pointerId); e.preventDefault(); });
    grip.addEventListener("pointermove", (e) => { if (from) setH(from.h + e.clientY - from.y); });
    for (const ev of ["pointerup", "pointercancel"]) grip.addEventListener(ev, () => { if (from && ed.style.height) keep(); from = null; });
    grip.addEventListener("keydown", (e) => { const d = { ArrowUp: -24, ArrowDown: 24 }[e.key]; if (d) { e.preventDefault(); setH(ed.offsetHeight + d); keep(); } });
    // A double tap on the grip lets the box grow with the text again.
    grip.addEventListener("dblclick", () => { ed.style.height = ""; store.remove("onebox-h"); placePop(); });
    ed.addEventListener("scroll", () => placePop());
  }
  // The box's height is kept, with the window's width it had it at, so the page can hold that place at the next start
  // while this file is on its way (the script in the head of index.html).
  new ResizeObserver(() => { const h = shell.getBoundingClientRect().height; if (h) store.set("onebox-box", innerWidth + "x" + +h.toFixed(2)); }).observe(shell);
  const range = () => [Math.min(selA, selB), Math.max(selA, selB)];
  // Where the character before (dir -1) or after (dir 1) a place in the text ends. A character is what a reader sees
  // as one: an emoji or a UCSUR glyph is two code units, or more with its joiners, and Backspace takes all of it.
  const graphemes = Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  function charEdge(o, dir) {
    const s = dir < 0 ? text.slice(Math.max(0, o - 64), o) : text.slice(o, o + 64);
    if (!s) return o;
    const parts = graphemes ? [...graphemes.segment(s)].map((g) => g.segment) : [...s]; // without Segmenter: code points
    return o + dir * parts[dir < 0 ? parts.length - 1 : 0].length;
  }

  ed.addEventListener("beforeinput", (e) => {
    if (e.isComposing || composing) return; // an IME writes into the DOM; the input handler reads it back
    const t = e.inputType;
    if (t === "historyUndo" || t === "historyRedo") { e.preventDefault(); stepBack(t === "historyRedo"); return; }
    let ins;
    if (t === "insertText" || t === "insertReplacementText") ins = e.data ?? e.dataTransfer?.getData("text/plain") ?? "";
    else if (t === "insertLineBreak" || t === "insertParagraph") ins = "\n";
    // A plain-text box gets the pasted text in e.data and no dataTransfer, like a textarea; a rich one the other way round.
    else if (t === "insertFromPaste" || t === "insertFromDrop" || t === "insertFromYank") ins = (e.data ?? e.dataTransfer?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n");
    else if (t.startsWith("delete")) ins = "";
    else return;
    e.preventDefault();
    readSel();
    let [a, b] = range();
    const tr = e.getTargetRanges?.()[0];
    // A suggestion from the keyboard, an autocorrection or a text replacement names the stretch it replaces. Without
    // one, a replacement takes the word at the caret.
    if (t === "insertText" || t === "insertReplacementText") {
      if (tr && !tr.collapsed && ed.contains(tr.startContainer) && ed.contains(tr.endContainer)) { a = offsetOf(tr.startContainer, tr.startOffset); b = offsetOf(tr.endContainer, tr.endOffset); }
      else if (a === b && t === "insertReplacementText") { a -= /\S*$/.exec(text.slice(0, a))[0].length; b += /^\S*/.exec(text.slice(b))[0].length; }
    }
    if (a === b && t.startsWith("delete")) {
      if (t === "deleteContentBackward") a = charEdge(a, -1);
      else if (t === "deleteContentForward") b = charEdge(b, 1);
      else if (tr && ed.contains(tr.startContainer)) { a = offsetOf(tr.startContainer, tr.startOffset); b = offsetOf(tr.endContainer, tr.endOffset); }
      if (a === b && /Backward/.test(t)) a = text.slice(0, a).search(/\S+\s*$/) < 0 ? 0 : text.slice(0, a).search(/\S+\s*$/);
    }
    if (a === b && !ins) return;
    apply(a, b, ins);
  });
  function fromDom() {
    let out = "";
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) out += c.data;
        else if (c.nodeName === "BR") { if (!c.dataset.s) out += "\n"; }
        else { if (c.nodeName === "DIV" && out && !out.endsWith("\n")) out += "\n"; walk(c); }
      }
    })(ed);
    // The DOM has the edit in it already, and the selection is where the edit left it. The step to take back is the
    // text and the selection from before: selA and selB still hold those, since they are not read while composing.
    const a0 = selA, b0 = selB;
    readSel();
    if (out === text) return;
    remember(" ", a0, b0);
    tapped = null;
    text = out;
    draw(); reveal(); pushOut();
  }
  ed.addEventListener("input", (e) => { if (!composing && !e.isComposing) fromDom(); });
  ed.addEventListener("compositionstart", () => { composing = true; });
  ed.addEventListener("compositionend", () => { composing = false; fromDom(); });
  // Paste is taken from the clipboard event itself, so it does not depend on what beforeinput carries.
  ed.addEventListener("paste", (e) => {
    const t = (e.clipboardData?.getData("text/plain") ?? "").replace(/\r\n?/g, "\n");
    if (!t) return;
    e.preventDefault();
    readSel();
    apply(...range(), t);
  });
  for (const ev of ["copy", "cut"]) ed.addEventListener(ev, (e) => {
    readSel();
    const [a, b] = range();
    if (a === b) return;
    e.clipboardData.setData("text/plain", text.slice(a, b));
    e.preventDefault();
    if (ev === "cut") apply(a, b, "");
  });
  // Undo and redo run on the box's own steps. They are asked for by Ctrl/Cmd+Z, with Shift for redo,
  // by the Undo button under the box, and by the browser's own undo where it fires, which arrives in beforeinput.
  function stepBack(again) {
    const from = again ? redo : undo, to = again ? undo : redo;
    if (!from.length) return;
    to.push([text, selA, selB]);
    [text, selA, selB] = from.pop();
    tapped = null; lastPush = 0; // typing right after a step back is a step of its own, not part of the one before
    draw(); reveal(); pushOut();
  }
  // The press must not take the caret out of the box: on a phone that would close the keyboard.
  undoEl.addEventListener("pointerdown", (e) => e.preventDefault());
  undoEl.addEventListener("click", () => stepBack(false));
  ed.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
    e.preventDefault();
    stepBack(e.shiftKey);
  });

  ed.addEventListener("focus", () => { focused = true; setTimeout(() => { if (readSel()) refresh(); }, 0); });
  ed.addEventListener("blur", () => { focused = false; refresh(); });
  ed.addEventListener("pointerdown", () => { pointerDown = true; });
  addEventListener("pointerup", () => { if (pointerDown) { pointerDown = false; if (focused && readSel()) refresh(); tapEnd(); } });
  // A press that turns into a scroll ends in pointercancel, not pointerup.
  addEventListener("pointercancel", () => { if (pointerDown) { pointerDown = false; downFrom = null; if (focused && readSel()) refresh(); } });
  document.addEventListener("selectionchange", () => {
    if (composing || document.activeElement !== ed || !readSel()) return;
    try { nativeSel.call(textEl, ...range()); textEl.dispatchEvent(new Event("select")); } catch {}
    if (!pointerDown) refresh();
  });
  addEventListener("resize", placePop);

  // ---------- Settings → Letters: each word's letters under its glyph, or glyphs only. It belongs to the one box, so
  // it sits under One box as its sub-setting: no glyph and no rule of its own, set in under the name. ----------
  {
    const lettersEl = mk("input", "switch"), row = mk("label", "setting setting-sub"), part = (cls, t) => { const n = mk("span", cls); n.textContent = t; return n; };
    lettersEl.type = "checkbox"; lettersEl.id = "onebox-letters"; lettersEl.checked = letters;
    row.append(part("setting-name", "Letters"), part("setting-help", "Show each word's letters under its glyph"), lettersEl);
    document.getElementById("onebox").closest(".setting").after(row);
    lettersEl.addEventListener("change", () => {
      letters = lettersEl.checked;
      store.set("onebox-letters", letters ? "1" : "0");
      root.classList.toggle("onebox-letters", letters);
      draw();
    });
  }

  // What the app asks of the box: where the caret is (for the notice under the box), a redraw when the font or the
  // Names setting changed, or a font arrived (the app calls sync() with every render), and to take its next write to
  // the textarea as an edit, with the caret at sel, that Undo can take back (edit(), from the cheat sheet).
  window.__onebox = {
    caret: () => (focused ? range()[1] : -1),
    edit: (sel) => { appEdit = { sel }; },
    sync: () => { if (look() !== lastLook) draw(); },
  };

  draw();
  document.fonts.ready.then(placePop);
})();
