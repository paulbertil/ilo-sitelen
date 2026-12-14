# ilo sitelen

Type toki pona, get a sitelen pona image to paste into WhatsApp, Discord or any chat. A free sitelen pona generator for your phone, no font to install.

A small installable web app (PWA). No build step, no backend: everything happens in the browser.

## Features

- Live preview that redraws as you type.
- **Copy image** puts a PNG on the clipboard. **Share** and **Save** are also available on the installed app.
- Capitalized words are treated as names and written in a cartouche, one glyph per sound. `jan Mali` becomes `[mama ala lipu ilo]`.
- Words the font cannot draw (outside pu, ku suli, the ku lili kiki, linluwi, su, te, to and wa, and the 34 newer words nasin nanpa 5 added, such as isipin, taki and unu) get a dashed red underline in the box (the word still being typed is spared), are listed under it, and are drawn as plain letters.
- Tap a glyph in the preview to see which word it is: the glyph and its word get the same ochre ring, and a bubble over the word shows the glyph, the word and its meaning (a word the chosen font shows as letters gets no glyph there). Tap the glyph again, tap anywhere else, or edit the text to clear it.
- Punctuation follows sitelen pona conventions: `.` becomes the middle dot, `:` the colon glyph, `?` and `!` are kept, commas are dropped. Inside a cartouche a comma stays: it is the syllable tick of nasin sitelen kalama pi linja lili, so `[pona,,]` reads Pona.
- Long glyphs: `pi(toki pona)` stretches pi under the phrase, `(tenpo ni) la` stretches la back under it. The font has long forms for a, alasa, anu, awen, kama, ken, kepeken, la, lon, nanpa, open, pi, pini, sona, tawa, wile and n; a run with a word the font cannot draw, or with a name in it, falls apart into its words.
- Each sentence starts on its own line, like handwritten sitelen pona. Can be turned off.
- **Settings** open from the chip at the bottom left of the preview, as a list in a dialog with a line of help per row: three sizes and three colors, each as a full-width pill of three buttons, where the Theme color, the default, draws the image Dark while the app is dark and White while it is light, and Dark and White stay as they are; a Font row of three cards, nasin nanpa, linja pona and seli kiwen, each showing the start of your message in that font; and switches for names and lines. Settings are remembered between visits.
- **Fonts**: nasin nanpa is built in and reads the app's notation as typed. linja pona and sitelen seli kiwen load from `fonts/` the first time they are used, and are kept for offline use from then on. Each gets the message spelled its own way (linja pona's ligatures, seli kiwen's UCSUR code points) and scaled to nasin nanpa's glyph height. No font stands in for another. A segment the chosen font cannot draw is shown as the typed letters, like a word that is not toki pona, with a dotted underline in the box and a line in the notice under it saying which: a word the font lacks (linja pona has no majuna, powe, linluwi, su, te, to, kiki or wa, and has n only as a ligature with a space after it, so a lone n is letters too; seli kiwen draws every word), an alternate glyph like `mute1`, a cartouche with syllable ticks, or in linja pona a `&` join, which that font has no form of. Long glyphs: seli kiwen draws them all; linja pona has only a long pi, in three lengths that cover one to three glyphs, and draws other long glyphs as plain words. A row makes extra room when a glyph reaches past it, as seli kiwen's long line does, in the image and in the one box, where a name with a tall frame and ticks under it makes its row taller on both sides. While a font is on its way the preview dims and Copy and Share wait for it; a font that cannot be loaded puts the choice back to nasin nanpa for that launch and says so. The tap bubble and Recents use the font too; a recent keeps the font it was sent in, and has no thumbnail until that font has loaded. The cheat sheet draws its tiles in the font and leaves out what the font cannot draw; a glyph wider than its tile, as a name can be in a font of your own, is made smaller to fit.
- **Your own font**: the fourth font card, dashed with a plus, takes a font file (.otf, .ttf or .woff; a .woff2 cannot be read in the page) and makes it a fourth font. The file is kept in the browser's IndexedDB and a note on what it draws in localStorage; nothing is uploaded. Such a font is driven by code points: a word is drawn when the font has a glyph at its code point on the UCSUR chart (as updated on 2026-01-17, which has 164 of the 181 words), a cartouche, a join or a long glyph when the font has the UCSUR character that makes one, and everything else is letters. A cartouche with dots or syllable ticks, `[nasa. olin]` or `[pona,,]`, is drawn in a font made in sitelen mi that frames them (its file says so: rules 2 or later), and is letters in any other. A font with a glyph past the chart's last word numbers the words after ku its own way, so of those only pake to su are taken from it. A font made in [sitelen mi](https://sitelenmi.ilositelen.app), the sibling app that makes such fonts, says so in the file, and says what is drawn in it: the 17 words without a code point are drawn from it too, typed in letters, which such a font turns into the word's glyph, and so are its variants, typed as here (`pana1`). A long glyph, a name or a join that holds such a word or a variant is typed in letters all through, in sitelen mi's own notation (`pi(kulijo nimisin)`): a browser shapes letters and code points apart, so a font's rules do not reach from one to the other. Between the pieces of such a long glyph or name goes a no-break space, since Chrome shapes the text of an image word by word, cut at each space. So is a la that holds the words before it, with no space before la (`(kulijo jami)la`). One the font does not draw long (a la in a font with no la drawn, which has not got the reversed long glyph's characters, U+F199A and U+F199B) is drawn as its words. A join typed so is drawn when it was made as a compound, and not cleared there since. In a long glyph, typed whole or by code points, a join not made there goes in as its words, and `pi(toki+pona lili)` is drawn as `pi(toki pona lili)`: the font's line would stop at the join's sign, with the rest outside it. A font added before this was so is read again from its kept file, once, on the next visit. A line under the cards says how many of the words it draws, and has Change and Remove. It is fitted to nasin nanpa on up to forty of its words, not on toki alone. A recent made in it goes back to nasin nanpa when the font is removed or changed for another, and on another device. Under the count line, a link to sitelen mi asks you to draw a font of your own there. It is written in the page itself, not made by the script, so search engines that do not run scripts find it too.
- Light or dark: the app follows your device, and the button in the top bar flips it: it shows pimeja while the app is light and walo while it is dark. Flip back to what your device shows and it follows the device again.
- Works offline once installed. An install banner explains how on iOS, Android and desktop.
- **Feature spotlight: sitelen mi**: once, on a visit after the first, a note from jan Pewi tells about [sitelen mi](https://sitelenmi.ilositelen.app), the sibling app where you draw your own font: "nasin sitelen pona mi" draws itself in jan Pewi's own hand, from the strokes kept in a font made there. It waits until the visit's look for a new version is done, then for a visit where no Update or one box offer and no dialog is up (the install band may stay, under it), and does not come if you have already started typing or tapping. Have a look opens sitelen mi in a new tab; Later, Escape or a tap outside closes it. Either way it does not come again. It is switched on for everyone (`SPOTLIGHT_SITELEN_MI` in index.html); switching it off and releasing stops new showings only. `?spotlight=sitelen-mi` in the address lets it show once more in that browser, on a visit after the first.
- Opens from its cache, so it starts at once. When a new version is out, an Update banner offers it: one tap and the app reloads on the new version, message kept.
- **Recents** keeps the last 50 messages you copied, shared or saved, as the images you sent them. Open it from the panel button in the header; copy one again, tap it to bring it back into the message box, or remove it. A long note is cut off at 144px with a "+20 lines" chip in its corner; tap the chip to see the whole note, and again to fold it. Kept on this device only.
- **Export** and **Import**, on the line under Recents, move the list between devices as a link: the text and settings of each note, never the images, deflated into the link's fragment, which never reaches a server. Open the link on the other device, or paste it into Import under its Recents, and choose **Keep both** (one entry per note, the newer one wins) or **Replace**, which asks once more. The paste field is there because a link tapped on iOS opens in Safari, whose storage the Home Screen app does not share.
- **Cheat sheet**: every word the app draws, as a glyph tile with the word and a short meaning, grouped by function and theme, with a dashed tile for each variant the chosen font has (nasin nanpa's alternate glyphs, or the variants drawn in a font made in sitelen mi; none in a font without them) and a last group for the app's marks. A word the chosen font has no glyph for keeps its tile, with an empty dotted slot where the glyph would be; a tap still adds it, written as letters. Open it from the book icon above the message box, or from the "Check the cheat sheet" link when a word is flagged. A tap puts the word into your message where the caret last was, spaced as the parser needs; `[ ]` opens a cartouche and steps out of it again. On a phone it is a bottom sheet that stays open while you tap; on a wide screen it is a column beside the box and the caret goes back to the box after each tap.

## Writing tips

- Write names with a capital letter, or build a cartouche yourself: `[mama ala lipu ilo]`.
- Join glyphs with `&`, stack with `-`, scale with `+`: `toki&pona`.
- Add `1` after a word for its alternate glyph, or a higher number where there are more: `mute1`, `sewi1`, `ni3`.
- Put the words a long glyph covers in parentheses: `pi(toki pona)`, `(tenpo ni) la`.
- In a cartouche, a comma after a glyph reads a syllable instead of the first letter: `[pona,,]` is Pona.
- A sentence ending in `.`, `!` or `?` starts a new line in the image. A line break in the text does too.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The whole app: markup, styles, logic, and the embedded font |
| `fonts/` | The two fonts that load on demand, as woff2, with their licenses. `linja-pona-4.9.woff2` is linja pona 4.9 converted as is; `sitelen-seli-kiwen-2.3.woff2` is the juniko build of sitelen seli kiwen 2.3, cut down to ASCII, the joiners and the sitelen pona code points. The version is in the file name, so a new font is a new file and no cache serves the old one |
| `manifest.webmanifest` | PWA manifest (name, icons, standalone display) |
| `sw.js` | Service worker that serves the app shell from cache and hands over to a new version when the user taps Update. `CACHE` is bumped once per release (see Releasing). Font files go in their own cache, `FONTS`, kept across versions; a new font comes under a new file name, so bump `FONTS` only to clear old files out |
| `icons/` | App icons, rendered from the font's `ilo` glyph |
| `scripts/` | `og.html` draws the link card image; `test-place.mjs` checks where a cheat sheet tap lands; `release.sh` releases what is on `main` |

## Run locally

Any static file server works. For example:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/.

The cheat sheet's landing rules (where a tapped word, glue mark or cartouche goes) have a test:

```sh
node scripts/test-place.mjs
```

A font of your own has one too. It runs the app's code on `scripts/contract/`, a copy of what sitelen mi says of its fonts (every word's code point, and two fonts made there; sitelen mi's `scripts/contract.js` writes the folder). It fails when the two apps disagree on where a word is:

```sh
node scripts/test-own-font.mjs
```

The same folder holds `cases.json`: a few hundred texts, each with the glyphs a font made in sitelen mi gives for it, and `shape.js`, which sets a text in a font file. sitelen mi holds its own preview against that file; this test holds ilo sitelen against it. Every typed case is read and spelled by the app's code for the font as a font of your own, and what the app would hand the font has to draw what the font draws for the typing itself. A case marked `odd` there is typing that is off (a space too many, a bracket not closed), which ilo sitelen reads more kindly than a font can, so those are only counted; the few cases of the notation where ilo sitelen knowingly does otherwise are listed in the test with the reason. When sitelen mi changes how its fonts read a text, copy its `scripts/contract/` here and run both:

```sh
node scripts/test-cases.mjs
```

## Releasing

Merged work gathers on `main` and reaches nobody; `main` has a preview address of its own for trying it. Users get the `release` branch, which is what Vercel serves at ilositelen.app. A release sends them everything on `main` as one update, with one Update banner:

```sh
scripts/release.sh
```

It lists what is waiting and offers the next step. The first run opens the pull request that bumps `CACHE` in `sw.js`; once that is merged, the second run moves `release` forward to `main`. A change should not bump `CACHE` itself.

A fix that cannot wait for the rest goes straight to users: branch from `release`, bump `CACHE` there, and open the pull request against `release`. Afterwards merge `release` into `main` with a merge commit, not a squash, so that `release` stays behind `main`.

## Visit counts

The app uses Vercel Web Analytics, without cookies. Each page view is reported as one of three kinds: `/new`, `/returning` or `/installed` (opened from the Home Screen). The kind is worked out from whether the offline service worker is already in place; nothing is stored for it, and no ID is sent.

## Credits

Glyphs come from the [nasin nanpa](https://github.com/ETBCOR/nasin-nanpa) font by jan Itan, MIT licensed, the [linja pona](https://github.com/janSame/linja-pona) font by jan Same and David A Roberts, and the [sitelen seli kiwen](https://github.com/kreativekorp/sitelen-seli-kiwen) font by jan Lepeka (Rebecca Bettencourt). linja pona and sitelen seli kiwen are under the SIL Open Font License 1.1; the license texts are in `fonts/`. The embedded nasin nanpa is release 5.0.0-beta.3, converted to woff2 and otherwise untouched.

Word meanings in the cheat sheet follow Sonja Lang's public-domain dictionary in *Toki Pona: The Language of Good* (2014) and her word data at [tokipona.org/nimi_pu.txt](https://tokipona.org/nimi_pu.txt) and [tokipona.org/nimi_pi_pu_ala.txt](https://tokipona.org/nimi_pi_pu_ala.txt). Which words count as rare follows [lipu Linku](https://linku.la)'s 2026 word survey. The Very rare group (the words nasin nanpa 5 added) is glossed after [lipu Linku](https://linku.la)'s dictionary, CC BY-SA 4.0.
