/* Reads slides and scripts, and turns them into a practice. Everything happens in the browser: no file leaves it. */

/* ------------------------------------------------------------------ text */
const CJK = /[㐀-鿿]/;
export const SPLIT = /(?:(?<=[.?!])|(?<=[.?!][”"]))\s+/;
export const norm = x => x.replace(/\s+/g, " ").trim();
export const plain = x => norm(x.replace(/[{}]/g, "").replace(/\[click\]/g, " "));
export const sentences = x => plain(x).split(SPLIT).filter(Boolean);
export const wordCount = x => (plain(x).match(/[A-Za-z0-9][A-Za-z0-9’'.\-−]*/g) || []).length;
export const seconds = x => plain(x) ? Math.max(15, Math.round(wordCount(x) / 115 * 60 + 3)) : 30;
const set = s => new Set(s.trim().split(/\s+/));

const FUNCTION = set(`a an the and or but nor so yet of to in on at for from by with without as is are was were be been being am do does did done have has had having i you he she it we they
me him her us them my your his its our their this that these those there here who whom whose which what when where why how if then than because while although though since until unless
can could will would shall should may might must not no just also very too much many more most some any each every all both either neither such own same other another into onto over under
about after before between through during against among across up down out off again further once ll ve re s t d m don’t it’s we’ve let’s that’s i’m don't it's we've let's that's i'm one ones thing things way ways get gets got go goes
make makes made take takes took say says said see use used using new now well still even put bit lot quite rather`);
const CONTRAST = set("not never only no none nobody nothing first second third fourth fifth same different all both every but however instead why who how");
const QUIET = set("how who why all no but first");
const NUMS = "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion";
const NUMWORD = new Set(NUMS.split("|").filter(w => w !== "zero" && w !== "one"));
const PHRASE = `(?:minus )?(?:${NUMS})(?:[ -](?:(?:point|and) )?(?:${NUMS}))+(?: per ?cent)?|(?:${NUMS}) per ?cent`;
const TOKEN = new RegExp(PHRASE + "|\\[click\\]|[−-]?\\d[\\d.,]*\\d%?|\\d%?|[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ’'\\-]*", "g");
const ISPHRASE = new RegExp("^(?:" + PHRASE + ")$");

/** Mark numbers, words of contrast, and the last content word of each part of a sentence. */
function stressSentence(s) {
  const toks = [...s.matchAll(TOKEN)].filter(m => m[0] !== "[click]").map(m => [m[0], m.index, m.index + m[0].length]);
  const pick = new Map();
  for (const [w, a, b] of toks) {
    const l = w.toLowerCase();
    if (/^[−-]?\d/.test(w) || ISPHRASE.test(w) || NUMWORD.has(l) || (CONTRAST.has(l) && !QUIET.has(l))) pick.set(a, b);
  }
  let start = 0;
  for (const m of s.matchAll(/[,;:—–?!]\s|[.?!]?$/g)) {
    const end = m.index + m[0].length, part = toks.filter(([, a, b]) => a >= start && b <= m.index + 1);
    if (part.length >= 3 || end === s.length) {
      const c = part.filter(([w]) => !FUNCTION.has(w.toLowerCase()));
      if (c.length) { const [, a, b] = c[c.length - 1]; pick.set(a, b); }
      start = end;
    }
  }
  let out = "", pos = 0;
  for (const [a, b] of [...pick].sort((x, y) => x[0] - y[0])) { if (a < pos) continue; out += s.slice(pos, a) + "{" + s.slice(a, b) + "}"; pos = b; }
  return out + s.slice(pos);
}
export const autoStress = t => t.split("\n").filter(p => p.trim()).map(p => norm(p.replace(/[{}]/g, "")).split(SPLIT).filter(Boolean).map(stressSentence).join(" ")).join("\n");
/** The edit box shows stressed words as *word*. No stars and changed words: they are marked automatically. */
export function fromStars(text, old = "") {
  const t = text.replace(/[{}]/g, "").split("\n").filter(p => p.trim()).map(norm).join("\n");
  if (t.includes("*")) return t.replace(/\*([^*\n]+)\*/g, "{$1}").replace(/\*/g, "");
  return plain(t) === plain(old) ? t : autoStress(t);
}
export function keywords(en) {
  const seen = [];
  for (const m of en.matchAll(/\{([^}]*)\}/g)) if (!seen.some(x => x.toLowerCase() === m[1].toLowerCase()) && !CONTRAST.has(m[1].toLowerCase())) seen.push(m[1]);
  return seen.slice(0, 7).join(" · ");
}
export function numbers(slides) {
  const out = [], seen = new Set();
  for (const s of slides) for (const x of sentences(s.en)) for (const m of x.matchAll(/(?<![\w.])[−-]?\d[\d.,]*\d?(?:\s?%| percent| per cent)?/g)) {
    const n = m[0].replace(/[.,]+$/, "").trim();
    if (seen.has(n) || /^(?:(?:19|20)\d\d|\d)$/.test(n)) continue;
    seen.add(n); out.push([n, x]);
  }
  return out.slice(0, 14);
}

/* ------------------------------------------------------------------ pronunciation */
const ASWORDS = set("COVID NASA NATO UNESCO UNICEF OPEC PISA LASER");
/** Abbreviations in capitals are spelled out: ESG is E S G. */
export const spellOut = w => w.replace(/(?<![A-Za-z])[A-Z]{2,5}(?![A-Za-z])/g, m => ASWORDS.has(m) ? m : m.split("").join(" "));
const VOWELS = ["aɪɚ", "aʊɚ", "eɪ", "aɪ", "ɔɪ", "aʊ", "oʊ", "əʊ", "iː", "uː", "ɑː", "ɔː", "ɜː", "oː", "iə", "ɑ", "ɔ", "ɛ", "æ", "ɪ", "ᵻ", "ʊ", "ʌ", "ə", "ɐ", "ɚ", "ɜ", "i", "u", "o", "e", "a", "ɒ"];
const VSAY = {"aɪɚ": "eyer", "aʊɚ": "ower", "eɪ": "ay", "aɪ": "eye", "ɔɪ": "oy", "aʊ": "ow", "oʊ": "oh", "əʊ": "oh", "iː": "ee", "uː": "oo", "ɑː": "ah", "ɔː": "aw", "ɜː": "ur", "oː": "o", "iə": "ee-uh", "ɑ": "ah", "ɔ": "aw", "ɛ": "e", "æ": "a", "ɪ": "i", "ᵻ": "i", "ʊ": "uu", "ʌ": "u", "ə": "uh", "ɐ": "uh", "ɚ": "er", "ɜ": "ur", "i": "ee", "u": "oo", "o": "oh", "e": "e", "a": "a", "ɒ": "o"};
const CONS = ["tʃ", "dʒ", "p", "b", "t", "d", "k", "ɡ", "g", "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "h", "m", "n", "ŋ", "l", "ɹ", "r", "j", "w", "ɾ", "ʔ", "x", "ç"];
const CSAY = {"tʃ": "ch", "dʒ": "j", "ɡ": "g", "θ": "th", "ð": "th", "ʃ": "sh", "ʒ": "zh", "ŋ": "ng", "ɹ": "r", "j": "y", "ɾ": "t", "ʔ": "t", "x": "kh", "ç": "kh"};
const ONSET = new Set("p l|p ɹ|b l|b ɹ|t ɹ|t w|d ɹ|d w|k l|k ɹ|k w|ɡ l|ɡ ɹ|ɡ w|f l|f ɹ|θ ɹ|ʃ ɹ|s p|s t|s k|s m|s n|s l|s w|s p l|s p ɹ|s t ɹ|s k ɹ|s k w|k j|p j|b j|f j|m j|v j|h j|s k j".split("|"));
function units(ph) {
  const out = []; let i = 0, st = 0;
  while (i < ph.length) {
    const c = ph[i];
    if (c === "ˈ" || c === "ˌ") { st = c === "ˈ" ? 2 : 1; i++; continue; }
    const v = VOWELS.find(x => ph.startsWith(x, i));
    if (v) { out.push(["v", v, st]); st = 0; i += v.length; continue; }
    const k = CONS.find(x => ph.startsWith(x, i));
    if (k) { out.push(["c", k, 0]); i += k.length; continue; }
    i++;
  }
  return out;
}
function syllables(ph) {
  const u = units(ph), v = u.flatMap((x, i) => x[0] === "v" ? [i] : []);
  if (!v.length) return [];
  const cut = [0];
  for (let j = 0; j + 1 < v.length; j++) {
    const cons = u.slice(v[j] + 1, v[j + 1]).map(x => x[1]); let k = cons.length;
    while (k > 0) { const on = cons.slice(cons.length - k); if ((on.length === 1 && on[0] !== "ŋ") || ONSET.has(on.join(" "))) break; k--; }
    cut.push(v[j + 1] - k);
  }
  cut.push(u.length);
  return cut.slice(0, -1).map((a, j) => { const s = u.slice(a, cut[j + 1]); return [s, Math.max(0, ...s.map(x => x[2]))]; });
}
/** The word in plain letters, the stressed syllable in capitals. */
export function respell(ph) {
  return ph.split(" ").map(p => {
    const syl = syllables(p), top = Math.max(0, ...syl.map(x => x[1]));
    return syl.map(([u, s]) => {
      let x = u.map(([k, y]) => k === "v" ? VSAY[y] : CSAY[y] || y).join("");
      if (u.length > 1) x = x.replace("eye", "ai");
      for (const [a, b] of [["uhl", "ul"], ["uhn", "un"], ["ohr", "or"], ["awr", "or"], ["ahr", "ar"], ["err", "er"], ["urr", "ur"]]) x = x.replace(a, b);
      return top && s === top ? x.toUpperCase() : x;
    }).join("-");
  }).filter(Boolean).join(" ");
}
export function showIpa(ph) {
  return ph.split(" ").map(p => { const syl = syllables(p); return syl.map(([u, s]) => (syl.length > 1 ? s === 2 ? "ˈ" : s === 1 ? "ˌ" : "" : "") + u.map(x => x[1]).join("")).join("") || p; }).join(" ").replace(/ᵻ/g, "ɪ").replace(/ɐ/g, "ə").replace(/ɾ/g, "t");
}
export const GROUPS = [["Word stress", "Wrong stress is a common reason people do not understand a word. Make the part in CAPITALS longer, higher and louder."],
  ["th", "Put the tip of your tongue lightly between your teeth and let the air out. Not s, z or d."],
  ["v and w", "v: top teeth on your bottom lip, with voice. w: round lips, no teeth."],
  ["Word endings", "Say the last sounds, but do not add a vowel after them. Overdo it when you practise."],
  ["Numbers", "-teen: stress at the end, long. -ty: stress at the start, short. Pause before and after a number."],
  ["r and l", "r: curl your tongue back; it touches nothing. l: tongue tip behind your top teeth."],
  ["Names", "A name said correctly wins trust at once. The computer may read names wrongly: if you can, ask the person."],
  ["My words", "Words you added yourself."]];
const EASY = set("the this that these those they them their there then than with other another both three think thing things through without very have over every never even five seven give gives of we will would work world word well first last just most against different difference between because results");
export function example(w, sents) {
  const rx = new RegExp("(?<![A-Za-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9])", "i");
  return sents.filter(x => rx.test(x)).sort((a, b) => Math.abs(a.split(" ").length - 8) - Math.abs(b.split(" ").length - 8))[0] || "";
}
export async function makeItem(w, sents, phonemes) { const [ph] = await phonemes([spellOut(w)]); return {w, ipa: showIpa(ph || ""), say: respell(ph || ""), tip: "", ex: example(w, sents)}; }
export async function chooseWords(slides, phonemes) {
  const sents = slides.flatMap(s => sentences(s.en)), count = new Map(), names = new Map(), low = new Set();
  for (const x of sents) {
    for (const w of x.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ’'\-]*/g) || []) if (/^[a-zà-ÿ]/.test(w)) { low.add(w); count.set(w, (count.get(w) || 0) + 1); }
    for (const m of x.matchAll(/(?<=[a-z,;:] )((?:[A-ZÀ-Þ][A-Za-zÀ-ÿ’'\-]+)(?: (?:[A-ZÀ-Þ][A-Za-zÀ-ÿ’'\-]+))*)/g))
      if (m[1] !== m[1].toUpperCase() && !/^(?:I[’']|(?:January|February|March|April|May|June|July|August|September|October|November|December|English|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$)/.test(m[1])) names.set(m[1], (names.get(m[1]) || 0) + 1);
  }
  const cand = [...count.keys()].filter(w => w.length >= 4 && !EASY.has(w) && !FUNCTION.has(w) && !/[’']/.test(w));
  const nameList = [...names].sort((a, b) => b[1] - a[1]).map(x => x[0]).filter(n => !low.has(n.split(" ")[0].toLowerCase())).slice(0, 8);
  const ph = new Map(); (await phonemes(cand)).forEach((p, i) => ph.set(cand[i], p || ""));
  const info = cand.map(w => ({w, c: count.get(w), syl: syllables(ph.get(w)), u: units(ph.get(w))})).filter(x => x.u.length);
  const out = Object.fromEntries(GROUPS.map(g => [g[0], []])), used = new Set(), stems = new Set();
  const take = (group, limit, test, rank) => {
    const list = info.map(x => [rank(x), x]).sort((a, b) => { for (let i = 0; i < a[0].length; i++) { if (a[0][i] < b[0][i]) return -1; if (a[0][i] > b[0][i]) return 1; } return 0; });
    for (const [, x] of list) {
      if (out[group].length >= limit) break;
      const stem = x.w.replace(/(?:ations?|ating|ated|ates?|ing|ed|es|s|al|ally|ly|ments?)$/, "");
      if (used.has(x.w) || stems.has(stem) || !test(x)) continue;
      out[group].push(x.w); used.add(x.w); stems.add(stem);
    }
  };
  const cons = x => x.u.map(y => y[1]), late = x => Math.max(0, x.syl.findIndex(s => s[1] === 2));
  const ends = x => { let k = 0; for (const y of [...x.u].reverse()) { if (y[0] === "v") break; k++; } return k; };
  take("Word stress", 14, x => x.syl.length >= 3, x => [-(x.syl.length + (late(x) > 0 ? 1 : 0) + Math.min(x.c, 3) * .5), x.w]);
  take("th", 6, x => cons(x).some(y => y === "θ" || y === "ð"), x => [-x.c, -x.w.length]);
  take("v and w", 6, x => cons(x).includes("v"), x => [-x.syl.length, -x.c]);
  take("Word endings", 8, x => ends(x) >= 2, x => [-ends(x), -x.c, x.w]);
  take("r and l", 6, x => (cons(x).includes("ɹ") || cons(x).some(y => y === "ɚ" || y === "ɜː")) && cons(x).includes("l"), x => [-x.c, -x.w.length]);
  out.Names = nameList;
  const groups = [];
  for (const [group, tip] of GROUPS) {
    let items = [];
    if (group === "Numbers") { for (const [n, x] of numbers(slides)) if (/1[3-9]|[2-9]0|\./.test(n) && items.length < 6) items.push({w: n, ipa: showIpa((await phonemes([n]))[0] || ""), say: "", tip: "", ex: x}); }
    else for (const w of out[group]) { const it = await makeItem(w, sents, phonemes); if (it.ipa) items.push(it); }
    groups.push({group, tip, items});
  }
  return groups;
}

/* ------------------------------------------------------------------ scripts */
const HEADING = "\u0003";                                      // put before the headings of a PDF script: they help to find the slide, and are not spoken
function english(p) {
  if (!/[　-〿㐀-鿿＀-￯]/.test(p.replace("[点]", ""))) return p;
  return p.replace(/\[点\]/g, "[click]").split(/[　-〿㐀-鿿＀-￯]+/).filter(r => (r.match(/[A-Za-z]{2,}/g) || []).length >= 6 && /[.?!]/.test(r)).join(" ");
}
export function cleanScript(t) {
  t = t.replace(/\*\*(?:EN|English)\.?\*\*|^EN[.:]\s*/gm, "").replace(/\[(?!点\]|click\])[^\]\n]*\]/g, "");
  return t.split(/\n+/).map(p => norm(english(p).replace(/\[点\]|\[click\]|\(click\)/gi, "[click]").replace(/(?<![*\w])\*([^*\s](?:[^*\n]*[^*\s])?)\*(?![*\w])/g, "{$1}").replace(/[*_#>`]+|^\s*[-•–]\s+/g, "")))
    .filter(p => p && p[0] !== HEADING && !/^[-–—= ]*$/.test(p) && !/^(?:\[click\]\s*)+$/.test(p)).join("\n");
}
const questionsIn = t => [...t.matchAll(/^\W*Q\d*[.:)]\**\s*(.+?)\n\W*A\d*[.:)]\**\s*([^]+?)(?=\n\s*\n|\n\W*Q\d*[.:)]|$(?![^]))/gm)].map(m => { const q = plain(m[1]), s = q.match(/\s*[·(]\s*slide (\d+)\)?$/i); return [s ? q.slice(0, s.index) : q, plain(cleanScript(m[2])), s ? s[1] : ""]; });
function sections(t, heads) {
  const out = {};
  heads.forEach((a, i) => { const b = heads[i + 1], s = cleanScript(t.slice(a[1], b ? b[2] : t.length).split(/^#+\s|\f\n\u0003/m)[0]); if (s && !(a[0] in out)) out[a[0]] = s; });
  return out;
}
const content = x => new Set((x.match(/[A-Za-z]{3,}/g) || []).map(w => w.toLowerCase()).filter(w => !FUNCTION.has(w)).map(w => w.replace(/s+$/, "")));
function likeness(a, b) {                                    // 2 × longest common subsequence / both lengths
  const n = a.length, m = b.length; let prev = new Uint16Array(m + 1);
  for (let i = 0; i < n; i++) { const cur = new Uint16Array(m + 1); for (let j = 0; j < m; j++) cur[j + 1] = a[i] === b[j] ? prev[j] + 1 : Math.max(prev[j + 1], cur[j]); prev = cur; }
  return n + m ? 2 * prev[m] / (n + m) : 0;
}
/** Slides after the closing one, and slides called backup or appendix, are kept aside. */
export function parts(shown) {
  let closed = false;
  return shown.map(r => {
    const skip = closed || /^\s*(?:backup|appendix)\b/i.test(r.title);
    if (/\bthank(?:s| you)\b|\bquestions\?/i.test(r.title) && r.i > shown.length / 3) closed = true;
    return [r, skip];
  });
}
/** Which text belongs to which slide: by slide numbers, titles, order, or, with no marks at all, by content. */
export function matchScript(t, rows) {
  t = t.replace(/\r\n?/g, "\n");
  const ns = new Set(rows.map(r => r.i)), size = o => Object.keys(o).length;
  let heads = [...t.matchAll(/^[\s#*\[【(]*(?:Slide|Page|Folie|Diapositiva|幻灯片|第)[ \t]*(\d+)[ \t]*(?:张|页)?[\]】)]*(?![\d–-]).*$/gmi)].filter(m => ns.has(+m[1])).map(m => [+m[1], m.index + m[0].length, m.index]);
  let out = sections(t, heads);
  if (size(out) >= 2 || (size(out) && rows.length <= 3)) return [out, "slide numbers"];
  const n = x => x.toLowerCase().replace(/^[\W\d]+/, "").replace(/[^a-z0-9 ]/g, "").trim();
  heads = []; let last = 0;
  for (const m of t.matchAll(/^.+$/gm)) {
    const x = n(m[0]); if (x.length <= 3 || x.length >= 110) continue;
    let best = [0, 0];
    for (const r of rows) if (r.i > last && n(r.title).length > 3) { const v = likeness(x, n(r.title)); if (v > best[0]) best = [v, r.i]; }
    if (best[0] > .85) { heads.push([best[1], m.index + m[0].length, m.index]); last = best[1]; }
  }
  out = sections(t, heads);
  if (size(out) >= Math.max(2, .4 * rows.length)) return [out, "slide titles"];
  heads = [...t.matchAll(/^[ \t#*\u0003]*(\d{1,2})[ \t]*[.)、:：][ \t]*(\S.*)$/gm)].map(m => [+m[1], m[0].length < 90 ? m.index + m[0].length : m.index + m[0].length - m[2].length, m.index]);
  if (heads.length >= 3 && heads.every((h, i) => h[0] === i + 1) && heads.length <= Math.max(...ns)) { out = sections(t, heads); if (size(out) >= .6 * heads.length) return [out, "numbered paragraphs"]; }
  const shown = rows.filter(r => !r.hidden), every = shown.map(r => r.i), main = parts(shown).filter(x => !x[1]).map(x => x[0].i);
  for (const [rx, how] of [[/^[ \t]*(?:-{3,}|={3,}|\*{3,}|\f)[ \t]*$/m, "the order of the parts"], [/\n[ \t]*\n\s*/, "the order of the paragraphs"]]) {
    const got = t.split(rx).map(cleanScript).filter(Boolean);
    for (const ids of [main, every]) if (got.length === ids.length && got.length > 1) return [Object.fromEntries(ids.map((i, k) => [i, got[k]])), how];
  }
  const paras = cleanScript(t).split("\n").filter(x => x.split(" ").length > 3);
  if (!paras.length) return [{}, ""];
  // each paragraph goes to the slide it shares most words with, never backwards
  const slides = rows.filter(r => main.includes(r.i)), S = slides.map(r => content(r.title + " " + r.text)), P = paras.map(content), df = {};
  for (const s of S) for (const w of s) df[w] = (df[w] || 0) + 1;
  const N = S.length, M = P.length, best = [], back = [];
  P.forEach((p, i) => {
    best.push([]); back.push([]); let run = i ? best[i - 1][0] : 0, arg = 0;
    S.forEach((s, j) => {
      if (i && best[i - 1][j] > run) { run = best[i - 1][j]; arg = j; }
      let v = 0; for (const w of p) if (s.has(w)) v += Math.log(1 + N / df[w]);
      best[i].push(run + v / (1 + Math.sqrt(s.size)) - 1.2 * Math.abs((i + .5) / M - (j + .5) / N)); back[i].push(arg);
    });
  });
  let j = best[M - 1].indexOf(Math.max(...best[M - 1])); const way = [];
  for (let i = M - 1; i >= 0; i--) { way.unshift(j); j = back[i][j]; }
  out = {}; paras.forEach((x, i) => { const k = slides[way[i]].i; out[k] = out[k] ? out[k] + "\n" + x : x; });
  return [out, "the content of the slides"];
}

/* ------------------------------------------------------------------ files */
const xml = s => new DOMParser().parseFromString(s, "application/xml");
const tag = (el, name) => [...el.getElementsByTagNameNS("*", name)];
const paraText = p => [...p.getElementsByTagNameNS("*", "*")].map(e => e.localName === "t" && e.namespaceURI.includes("drawingml") ? e.textContent : e.localName === "br" ? " " : "").join("");
const ext = f => (f.name.match(/\.[^.]+$/) || [""])[0].toLowerCase();
async function unzip(file) { try { return await window.JSZip.loadAsync(file); } catch (e) { throw new Error(`${file.name} could not be opened. Is it a normal, unlocked file?`); } }
async function pptxRows(file) {
  const z = await unzip(file), text = async p => z.file(p) ? z.file(p).async("string") : "";
  const rels = async p => { const x = xml(await text(p) || "<r/>"); return Object.fromEntries(tag(x, "Relationship").map(r => [r.getAttribute("Id"), [r.getAttribute("Type") || "", r.getAttribute("Target") || ""]])); };
  const at = (base, target) => { if (target.startsWith("/")) return target.slice(1); const out = base.split("/").slice(0, -1); for (const s of target.split("/")) s === ".." ? out.pop() : out.push(s); return out.join("/"); };
  const pres = xml(await text("ppt/presentation.xml")), prel = await rels("ppt/_rels/presentation.xml.rels"), rows = [];
  for (const id of tag(pres, "sldId")) {
    const rid = [...id.attributes].find(a => a.localName === "id" && a.prefix)?.value, path = at("ppt/presentation.xml", (prel[rid] || [])[1] || ""), src = await text(path); if (!src) continue;
    const i = rows.length + 1, x = xml(src), shapes = tag(x, "sp").map(sp => {
      const ps = tag(sp, "p").filter(p => p.namespaceURI.includes("drawingml")), ph = tag(sp, "ph")[0], off = tag(sp, "off")[0];
      return {text: ps.map(paraText).join("\n"), type: ph ? ph.getAttribute("type") || "body" : "", y: off ? +off.getAttribute("y") : 0, size: Math.max(0, ...tag(sp, "rPr").map(r => +r.getAttribute("sz") || 0)), ps};
    });
    const cells = tag(x, "tc").map(c => tag(c, "p").map(paraText).join(" "));
    let title = (shapes.find(s => /^(?:title|ctrTitle)$/.test(s.type)) || {text: ""}).text;
    if (i === 1 && !title.trim()) { const big = shapes.filter(s => s.text.trim().length > 3).sort((a, b) => b.size - a.size)[0]; if (big) title = big.ps.filter(p => !big.size || tag(p, "rPr").some(r => +r.getAttribute("sz") >= big.size - 60)).map(paraText).join(" "); }
    if (!title.trim()) title = (shapes.filter(s => s.text.trim().length > 3 && s.text.trim().length < 120 && !/^[\W\d]+$/.test(s.text)).sort((a, b) => a.y - b.y)[0] || {text: "Slide " + i}).text;
    let notes = ""; const srel = await rels(path.replace(/([^/]+)$/, "_rels/$1.rels")), nr = Object.values(srel).find(r => r[0].endsWith("/notesSlide"));
    if (nr) notes = tag(xml(await text(at(path, nr[1]))), "sp").filter(sp => tag(sp, "ph")[0]?.getAttribute("type") === "body").map(sp => tag(sp, "p").map(paraText).join("\n")).join("\n");
    rows.push({i, title: norm(title).slice(0, 90), text: shapes.map(s => s.text).concat(cells).join("\n"), notes: cleanScript(notes), clicks: (src.match(/nodeType="clickEffect"/g) || []).length, hidden: x.documentElement.getAttribute("show") === "0"});
  }
  if (!rows.length) throw new Error(`No slides found in ${file.name}.`);
  return rows;
}
let pdfjs = null;
async function openPdf(file) {
  if (!pdfjs) { pdfjs = await import("./vendor/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href; }
  return pdfjs.getDocument({data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false}).promise;
}
/** The lines of a PDF page: pieces at the same height belong together. */
function pageLines(items, bold = () => false) {
  const out = []; let L = null;
  for (const x of items) {
    if (!x.str) continue;
    const [left, y] = [x.transform[4], x.transform[5]], h = x.height;
    if (!L || Math.abs(y - L.y) > .5 * Math.max(h, L.h, 4)) { if (!x.str.trim()) continue; L = {y, h, right: left, runs: []}; out.push(L); }
    const last = L.runs[L.runs.length - 1], gap = last && x.str.trim() && !/\s$/.test(last.s) && left - L.right > .2 * h;
    L.runs.push({s: (gap ? " " : "") + x.str, h, b: bold(x)}); L.h = Math.max(L.h, h); L.right = Math.max(L.right, left + x.width);
  }
  for (const L of out) {
    const sizes = {}; for (const r of L.runs) if (r.h) { const k = Math.round(r.h * 10) / 10; sizes[k] = (sizes[k] || 0) + r.s.trim().length; }
    L.size = +Object.keys(sizes).sort((a, b) => sizes[b] - sizes[a])[0] || L.h; L.text = norm(L.runs.map(r => r.s).join(""));
  }
  return out;
}
/** The title of a PDF slide: the line at the top, or the largest letters. SMALL CAPITALS are written as Small Capitals. */
function titleOf(lines, height, cover) {
  const big = Math.max(0, ...lines.map(l => l.h)), sorted = [...lines].sort((a, b) => b.y - a.y), got = [];
  const first = (!cover && sorted.find(l => l.y > .8 * height && l.h >= .6 * big && /[A-Za-z]{3}/.test(l.text))) || sorted.find(l => l.h > big - .6); if (!first) return "";
  for (const l of sorted) if (l === first || (got.length && Math.abs(l.h - first.h) < .6 && got[got.length - 1].y - l.y < 1.6 * first.h && got[got.length - 1].y > l.y)) got.push(l);
  return norm(got.map(l => { let s = ""; for (const r of l.runs) s += r.h && r.h < .95 * l.h && /[A-ZÀ-Þ]$/.test(s) && r.s === r.s.toUpperCase() ? r.s.toLowerCase() : r.s; return s; }).join(" "));
}
const pdfItems = async page => (await page.getTextContent()).items.filter(x => "str" in x);
async function pdfRows(doc) {
  const rows = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), items = await pdfItems(page);
    rows.push({i, title: titleOf(pageLines(items), page.getViewport({scale: 1}).height, i === 1).slice(0, 80) || "Slide " + i, text: items.map(x => x.str + (x.hasEOL ? "\n" : "")).join(""), notes: "", clicks: 0, hidden: false});
  }
  return rows;
}
/** The text of a script in PDF: wrapped lines joined again, without headings, small print and what is repeated on every page. Bold words are the stressed ones. */
async function pdfScript(doc) {
  const pages = [], SLIDE = /^[\s\[(【]*(?:Slide|Folie|Diapositiva|幻灯片|第)\s*\d+/i, seen = {}, key = l => l.text.replace(/\d+/g, "#") + Math.round(l.y / 4);
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), items = await pdfItems(page); await page.getOperatorList();
    const bold = x => { try { return /bold|black|heavy|semibold|demi/i.test(page.commonObjs.get(x.fontName).name); } catch (e) { return false; } };
    const lines = pageLines(items, bold); pages.push(lines); for (const k of new Set(lines.map(key))) seen[k] = (seen[k] || 0) + 1; page.cleanup();
  }
  const words = s => (s.match(/[A-Za-z]{2,}/g) || []).length, many = Math.max(3, .6 * pages.length);
  const mode = ls => { const n = {}; for (const l of ls) if (words(l.text) >= 4 && !CJK.test(l.text)) n[l.size] = (n[l.size] || 0) + l.text.length; return +Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 0; };
  const usual = mode(pages.flat()), out = []; let spoken = 0, marked = 0;
  for (const all of pages) {
    const body = mode(all) || usual, lines = all.filter(l => seen[key(l)] < many || SLIDE.test(l.text)), kept = [];
    for (const l of lines) {
      const real = l.runs.filter(r => r.s.trim() && !(r.h < .85 * l.size && /^\s*(?:click|点)\s*$/i.test(r.s))), chinese = (l.text.match(/[㐀-鿿]/g) || []).length, allBold = real.length && real.every(r => r.b);
      const prior = kept.filter(Boolean).pop(), label = l.runs.find(r => r.s.trim());
      if (SLIDE.test(l.text)) kept.push({t: l.text, head: true});
      else if (l.size > 1.12 * body) kept.push({t: HEADING + l.text, head: true});
      else if (label.b && !allBold && /^(?:cues?|key ?words?|say|pronunciation|notes?)[.:]?$/i.test(label.s.trim())) kept.push(null);
      else if (chinese && (chinese > .25 * l.text.length || words(l.text) < 6)) kept.push(null);
      else if (allBold && (Math.abs(l.size - body) > .04 * body || (prior && prior.head))) kept.push({t: HEADING + l.text, head: true});
      else if (l.size < .86 * body) kept.push(null);
      else {
        let s = "", run = "", on = false; const close = () => { const m = run.match(/^(\s*)([^]*?)([.,;:!?]*\s*)$/); s += on && m[2] ? m[1] + "{" + m[2] + "}" + m[3] : run; run = ""; };
        for (const r of l.runs) {
          if (!real.includes(r) && r.s.trim()) { close(); on = false; s += " [click] "; continue; }
          const b = r.b && !allBold; if (b !== on) { if (!r.s.trim()) { run += r.s; continue; } close(); on = b; } run += r.s;
        }
        close(); kept.push({t: norm(s), l});
      }
    }
    const texts = kept.filter(k => k && k.l), right = Math.max(0, ...texts.map(k => k.l.right));
    let tight = Infinity; kept.forEach((k, i) => { const p = kept[i - 1]; if (k && k.l && p && p.l && p.l.y > k.l.y) tight = Math.min(tight, p.l.y - k.l.y); });
    let before = null, first = true;
    for (const k of kept) {
      const end = out[out.length - 2] || "";
      if (k && k.l && before && before.l && before.l.y - k.l.y <= 1.2 * tight && !k.t.startsWith("[click]") && (before.l.right > .8 * right || (/^\{?[a-z(]/.test(k.t) && !/[.?!:]\}?$/.test(before.t)))) out[out.length - 1] += (/[a-z]-$/.test(out[out.length - 1]) ? "" : " ") + k.t;
      else if (k && k.l && first && out.length > 1 && end && end[0] !== HEADING && !SLIDE.test(end) && !/[.?!:”"]\}?$/.test(end) && /^\{?[a-z]/.test(k.t)) { out.pop(); out[out.length - 1] += " " + k.t; }
      else if (k) out.push(k.t);
      if (k) first = false; before = k;
    }
    for (const k of texts) { spoken += k.t.length; marked += (k.t.match(/\{[^}]*\}/g) || []).join("").length; }
    out.push("\f");
  }
  let t = out.join("\n").replace(/\} \{/g, " "); if (marked > .4 * spoken) t = t.replace(/[{}]/g, "");
  return t;
}
async function pdfPictures(doc, tell) {
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) {
    tell(`Making the slide pictures: ${i} of ${doc.numPages}`);
    const page = await doc.getPage(i), vp = page.getViewport({scale: 1400 / page.getViewport({scale: 1}).width}), c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({canvasContext: c.getContext("2d"), viewport: vp}).promise;
    out.push(await new Promise(r => c.toBlob(r, "image/jpeg", .86))); page.cleanup();
  }
  return out;
}
async function textOf(file, doc) {
  if (doc) return pdfScript(doc);
  if (ext(file) === ".docx") {
    const x = await (await unzip(file)).file("word/document.xml").async("string");
    return tag(xml(x.replace(/[{}]/g, "")), "p").filter(p => p.namespaceURI.includes("wordprocessingml")).map(p => tag(p, "*").map(e => e.localName === "t" ? e.textContent : e.localName === "br" || e.localName === "tab" ? " " : "").join("")).join("\n");
  }
  return (await file.text()).replace(/[{}]/g, "");
}
const MONTHS = {}; "jan january enero januar|feb february febrero februar|mar march marzo märz|apr april abril|may mayo mai|jun june junio juni|jul july julio juli|aug august agosto|sep sept september septiembre|oct october octubre oktober|nov november noviembre|dec december diciembre dezember".split("|").forEach((ms, i) => ms.split(" ").forEach(m => { MONTHS[m] = i + 1; }));
const MON = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DATE = new RegExp(`\\b(20\\d\\d)[-./](\\d\\d?)[-./](\\d\\d?)\\b|\\b(\\d\\d?)[./](\\d\\d?)[./](20\\d\\d)\\b|\\b(\\d\\d?)(?:st|nd|rd|th|\\.)?\\s+(?:of\\s+|de\\s+)?(${MON})\\.?,?\\s+(?:de\\s+)?(20\\d\\d)\\b|\\b(${MON})\\.?\\s+(\\d\\d?)(?:st|nd|rd|th)?,?\\s+(20\\d\\d)\\b|(20\\d\\d)\\s*年\\s*(\\d\\d?)\\s*月\\s*(\\d\\d?)\\s*日`, "gi");
export const isoDate = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function dates(t) {
  return [...t.matchAll(DATE)].map(g => g[1] ? [g[1], g[2], g[3]] : g[4] ? [g[6], g[5], g[4]] : g[7] ? [g[9], MONTHS[g[8].toLowerCase()], g[7]] : g[10] ? [g[12], MONTHS[g[10].toLowerCase()], g[11]] : [g[13], g[14], g[15]])
    .map(([y, m, d]) => { const x = new Date(+y, m - 1, +d, 12); return x.getMonth() === m - 1 && x.getDate() === +d ? isoDate(x) : ""; }).filter(Boolean);
}
const DULL = set("draft final copy version pptx new slides deck presentation ppt talk script speaker notes bilingual check en");
const tokens = name => new Set((name.replace(/\.[A-Za-z]+$/, "").toLowerCase().match(/[a-z]{2,}/g) || []).filter(w => !DULL.has(w) && !/^v+$/.test(w)));
/** The talk these files are a newer version of, by file name or by the titles of the slides. */
function sameAs(files, talks, rows) {
  let best = [0, null];
  for (const t of talks) {
    if (files.some(f => (t.sources || []).includes(f.name))) return t;
    const had = new Set(t.slides.map(s => s.title)), share = rows.length ? rows.filter(r => had.has(r.title)).length / rows.length : 0; if (rows.length > 2 && share > best[0]) best = [share, t];
  }
  for (const f of files) { const a = tokens(f.name); for (const t of talks) for (const s of t.sources || []) {
    const b = tokens(s), both = [...a].filter(w => b.has(w)).length; if (!a.size || !b.size) continue;
    const v = both > 1 || (both === a.size && both === b.size) ? both / Math.min(a.size, b.size) : 0; if (v > best[0]) best = [v, t];
  } }
  return best[0] >= .6 ? best[1] : null;
}
export const ACCEPT = [".pptx", ".pdf", ".docx", ".md", ".txt"];
/** Look through the files: which are the slides, which is the script, and what they say. */
export async function look(files, talks) {
  for (const f of files) if (!ACCEPT.includes(ext(f))) throw new Error(`${f.name}: please use PowerPoint (.pptx), PDF, Word (.docx) or a text file. Keynote and old .ppt files can be exported to one of these.`);
  let deck = null, pdf = null, script = null, scriptDoc = null;
  for (const f of files) {
    if (ext(f) === ".pptx") deck = f;
    else if (ext(f) === ".pdf") { const doc = await openPdf(f), v = (await doc.getPage(1)).getViewport({scale: 1}); if (v.width > v.height) pdf = {file: f, doc}; else { script = f; scriptDoc = doc; } }
    else { script = f; scriptDoc = null; }
  }
  const used = [deck, pdf && pdf.file, script].filter(Boolean), rows = deck ? await pptxRows(deck) : pdf ? await pdfRows(pdf.doc) : [];
  const t = script ? await textOf(script, scriptDoc) : "", [texts, how] = t && rows.length ? matchScript(t, rows) : [{}, ""];
  for (const r of rows) r.en = texts[r.i] || r.notes;
  const shown = rows.filter(r => !r.hidden), marks = parts(shown), live = marks.filter(x => !x[1]).map(x => x[0]), has = live.filter(r => r.en), today = isoDate(new Date());
  const cover = rows.length ? rows[0].text + "\n" + rows[rows.length - 1].text + "\n" + rows.filter(r => /thank/i.test(r.title)).map(r => r.text).join("\n") : "";
  const when = [cover, t.slice(0, 1500), used.map(f => f.name.replace(/_/g, " ")).join(" ")].flatMap(dates).find(x => x >= today) || "";
  let name = rows.length ? rows[0].title.split(/[:：]\s|[:：]$/)[0].trim() : "";
  if (name.length < 4 || !/[A-Za-z]{2,}/.test(name) || (!deck && /\b[A-Z]\b \b[A-Z]\b/.test(name))) name = norm((used[0] || {name: ""}).name.replace(/\.[^.]+$/, "").replace(/20\d\d[-_.]?\d\d[-_.]?\d\d|[_-]+/g, " "));
  const sec = live.reduce((a, r) => a + seconds(r.en), 0), old = sameAs([deck, pdf && pdf.file].filter(Boolean), talks, rows); let warn = [];
  if (!rows.length) warn.push("Add your slides: a PowerPoint file, or a PDF with wide pages.");
  else if (!has.length) { if (!old) warn.push("No English script found. Add a script file, or write it later on each slide with Edit."); }
  else if (has.length < live.length) warn.push("No script for slide " + live.filter(r => !r.en).map(r => r.i).join(", ") + ".");
  if (how === "the order of the paragraphs") warn.push("The script has no slide numbers, so each slide gets one paragraph, in order. Please check the list below.");
  if (how === "the content of the slides") warn.push("The script has no slide numbers, so it was matched by content. Please check the list below.");
  return {used, deck, pdf, script, rows, marks, qa: questionsIn(t), files: used.map(f => ({name: f.name, kind: f === script ? "script" : "slides"})), name: name.slice(0, 60), date: when, limit: has.length ? Math.ceil(sec / 60) : 0, minutes: sec / 60, ok: !!rows.length, pictures: !!pdf,
    slides: live.length, backup: marks.length - live.length, scripted: has.length, source: Object.keys(texts).length ? "the script file, by " + how : has.length ? "the speaker notes" : old ? "the script you already have" : "", warn, old};
}

/* ------------------------------------------------------------------ the practice */
const QUESTIONS = ["What is your main finding, in one sentence?", "Why does this matter?", "What is new here, compared with earlier work?", "Why did you choose this method?", "What data do you use?", "What is the biggest limitation?", "How sure are you about this result?", "Could there be another explanation?", "Who could use this, and how?", "What will you do next?"];
export const CONTROL = [["In one sentence", "What is the talk about?"], ["Why it matters", "Why should people care?"], ["How it works", "What did you do?"], ["The result", "What did you find?"], ["The limit", "What is the biggest weakness?"], ["Next", "What comes next?"], ["The ask", "What do you want from the audience?"]];
/** Up to four days of practice before the talk, and the day itself. */
export function planFor(when, n) {
  if (!/^\d{4}-\d\d-\d\d$/.test(when || "")) return [];
  const d = new Date(when + "T12:00"), today = new Date(isoDate(new Date()) + "T12:00"), left = Math.round((d - today) / 864e5); if (isNaN(d) || left < 0) return [];
  const half = Math.max(1, Math.floor((n + 1) / 2));
  const prep = [["First recording", [["Record the whole talk. Reading is fine. Do not stop. Save it: this is your starting point.", "run"], ["Pronunciation: Word stress and Numbers, each word three times.", "say"], ["Learn the first two slides and the last one by heart.", "slide"], ["Listen once. Write down three problems only.", "run"]]],
    [`Slides 1–${half}`, [["Three rounds for each slide: script → keywords → picture only.", "slide"], ["Repeat each script once, after the voice.", "slide"], ["No slides: explain the talk in 60 seconds.", "map"]]],
    [n > half ? `Slides ${half + 1}–${n}` : "All slides again", [["Three rounds for each slide: script → keywords → picture only.", "slide"], ["Pronunciation: th, Word endings, Names.", "say"], ["Five random questions. Answer first, then look.", "qa"], ["One full run with keywords only.", "run"]]],
    ["Without the script", [["One full run with your real slides and the clicks, timed.", "run"], ["Eight random questions and all the rescue lines.", "qa"], ["One more full run. Compare it with your first recording.", "run"], ["Test the room or the call: microphone, screen, animations.", "run"]]]];
  const last = ["The talk", [["Say the first two slides three times.", "slide"], ["One last full run, at least two hours before. No changes after that.", "run"], ["Speak slowly. Pause one second after each slide.", "map"]]], free = Math.min(4, left), days = [];
  for (let j = 0; j < free; j++) {
    const block = prep.slice(Math.round(j * 4 / free), Math.round((j + 1) * 4 / free)), x = new Date(d); x.setDate(x.getDate() - (free - j));
    days.push([x, block.map(b => b[0]).join(" · "), `${Math.min(2, Math.max(1, block.length))} × 40 min`, block.flatMap(b => b[1])]);
  }
  days.push([d, last[0], "25 min", last[1]]);
  return days.map(([x, title, min, tasks]) => ({date: isoDate(x), title: x.toLocaleDateString("en-GB", {weekday: "long"}) + " · " + title, min, tasks}));
}
export const live = t => t.slides.filter(s => !s.skip);
function newId(name, taken) { const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "talk"; let s = base, i = 2; while (taken.includes(s)) s = base + i++; return s; }
/** Build a new talk, or bring an old one up to date. Returns the talk and its pictures (slide number → image). */
export async function build(found, {name, date, limit, update, taken}, phonemes, tell) {
  const old = update || null, id = old ? old.id : newId(name, taken), was = old ? old.slides : [], pictures = {}; let warn = "";
  if (found.pdf) {
    const pages = await pdfPictures(found.pdf.doc, tell), shown = found.rows.filter(r => !r.hidden), list = pages.length === shown.length ? shown : found.rows;
    if (pages.length !== list.length) warn = `The PDF has ${pages.length} pages and the deck ${found.rows.length} slides, so the pictures may not match.`;
    list.forEach((r, i) => { if (pages[i]) pictures[r.i] = pages[i]; });
  }
  tell("Marking the script");
  const slides = found.marks.map(([r, skip]) => {
    const en = /\{[^{}]+\}/.test(r.en) ? r.en : autoStress(r.en), o = was.find(x => plain(en) && plain(x.en) === plain(en)) || was.find(x => x.n === r.i && (was.length === found.marks.length || !en));
    const s = {n: r.i, title: r.title, msg: r.title, keys: keywords(en), en, clicks: r.clicks || (found.deck ? 0 : en.split("[click]").length - 1), sec: seconds(en), skip, body: r.text.split("\n").map(norm).filter(x => x && x !== r.title).slice(0, 7)};
    if (o) { if (o.msg !== o.title) s.msg = o.msg; s.skip = o.skip; if (!en || plain(o.en) === plain(en)) { s.keys = o.keys; s.en = o.en; s.sec = o.sec; } if (!found.deck && !s.clicks) s.clicks = o.clicks; }
    return s;
  });
  const on = slides.filter(s => !s.skip), sources = [found.deck, found.pdf && found.pdf.file, found.script].filter(Boolean).map(f => f.name); let words = old ? old.words : [];
  tell("Choosing words to practise");
  try { const fresh = await chooseWords(on, phonemes); words = old ? fresh.map(g => g.group === "My words" ? old.words.find(x => x.group === "My words") || g : g) : fresh; }
  catch (e) { if (!old) words = GROUPS.map(([group, tip]) => ({group, tip, items: []})); warn = warn || "The pronunciation words could not be prepared, because the dictionary did not load. Everything else works."; }
  const t = old ? {...old, name: name || old.name, slides, words, numbers: numbers(on), sources: [...new Set([...(old.sources || []), ...sources])], qa: [...old.qa, ...found.qa.filter(q => !old.qa.some(x => x[0] === q[0]))]}
    : {id, name, date, limit, created: isoDate(new Date()), sources, slides, words, numbers: numbers(on), qa: [...found.qa, ...QUESTIONS.filter(q => !found.qa.some(x => x[0] === q)).map(q => [q, "", ""])], control: CONTROL.map(([l, q]) => [l, q, ""]), plan: planFor(date, on.length)};
  if (old) { if (limit) t.limit = limit; if (date && date !== old.date) { t.date = date; t.plan = planFor(date, on.length); } }
  return {talk: t, pictures, warn};
}
export const RESCUE = [["Did not hear", "Sorry, could you say that again, please?"], ["Did not understand", "Let me check that I understand. Are you asking about the data or the method?"], ["Need time", "That’s a good question. Let me think for a second."], ["Do not know", "I don’t know that yet. I will check and write to you."], ["Not tested", "We haven’t tested that yet."], ["Interrupted", "Let me finish this point, and then I’ll come back to your question."], ["Lost your words", "The main point of this slide is this: …"], ["Said it wrong", "Let me say that again more simply."], ["They disagree", "I see your point. What would convince you?"], ["Out of time", "I’ll skip to the last slide."], ["Technical problem", "Can you see my slides now?"]];
export const EXAMPLE = {name: "Example: Why cities plant trees", qa: [["What is your main point, in one sentence?", "A tree is one of the cheapest ways to cool a street, but only if someone waters it."], ["What is the biggest difficulty?", "Time. A young tree gives very little shade for the first years."]],
  control: ["We ask each street to plant twenty trees and to name one person who looks after them.", "Streets without trees get very hot, and people stay inside.", "Trees give shade, and their leaves release water into the air.", "The same street feels cooler, and people stay outside longer.", "It takes years before you feel the difference.", "Choose one street and start.", "One street, twenty trees, one name."],
  slides: [["Why cities plant trees", "Good morning, and thank you for coming. In the next three minutes, I want to show you why a tree is one of the best things a city can buy."], ["Trees cool the street", "On a hot day, a street without trees can feel like an oven. Trees change that in two ways.\n[click] They give shade.\n[click] And their leaves release water into the air. So the same street feels cooler, and people stay outside longer."], ["Trees need time", "But there is a problem. A young tree gives very little shade. It takes years before the street feels the difference.\nSo the question is not whether to plant. The question is who will water it."], ["What I ask of you", "Here is my request. Choose one street, plant twenty trees, and name one person who looks after them. Thank you. I am happy to take your questions."]]};
