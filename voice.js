/* Runs beside the page: the pronunciation dictionary and the natural voice (Kokoro). Both are downloaded once and then work in the browser; the text is not sent anywhere. */
const DICTIONARY = "https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/dist/phonemizer.js";
const KOKORO = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";
let dict = null, tts = null;
async function phonemes(list) {
  if (!dict) dict = (await import(DICTIONARY)).phonemize;
  const out = []; for (const w of list) out.push((await dict(w, "en-us")).join(" ")); return out;
}
/* The large model runs on the graphics chip and is fast; the small one runs anywhere and is slower. */
async function fast() { try { return !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) && !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; } }
async function start() {
  const {KokoroTTS} = await import(KOKORO); let seen = -1;
  const load = o => KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {...o, progress_callback: p => {
    if (p.status === "progress" && /\.onnx/.test(p.file || "")) { const v = Math.floor(p.progress); if (seen !== v) { seen = v; postMessage({progress: v}); } }
  }});
  if (await fast()) try { const t = await load({dtype: "fp32", device: "webgpu"}); await t.generate("Ready.", {voice: "af_heart"}); return t; } catch (e) { seen = -1; }
  return load({dtype: "q8", device: "wasm"});
}
const voice = () => tts || (tts = start().catch(e => { tts = null; throw e; }));
function wav(x, rate) {                                   // 16-bit mono, with a little silence at both ends
  const pad = Math.round(rate * .08), n = x.length + 2 * pad, b = new ArrayBuffer(44 + 2 * n), v = new DataView(b), str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + 2 * n, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, 2 * n, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + 2 * (i + pad), Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([b], {type: "audio/wav"});
}
let line = Promise.resolve();
onmessage = e => {
  const {id, kind, list, text, voice: name, speed} = e.data;
  const work = async () => {
    try {
      if (kind === "phonemes") postMessage({id, value: await phonemes(list)});
      else if (kind === "size") postMessage({id, value: await fast() ? 330 : 90});
      else { const a = await (await voice()).generate(text, {voice: name, speed}); postMessage({id, value: wav(a.audio, a.sampling_rate)}); }
    } catch (err) { postMessage({id, error: String(err && err.message || err)}); }
  };
  if (kind !== "speak") work(); else line = line.then(work);
};
