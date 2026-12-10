// Shadowing: hear a sentence (normal or slow), record yourself saying it, then play both and look at the
// pitch of your voice. Loaded only when the page opens. The recording never leaves the device.
// The browser's speech voice can't be recorded, so your pitch line is compared with the expected pattern (Tokyo
// accent, from the dictionary) instead: engine/pitch.js tracks, cleans and scores it word by word.
import * as P from '../engine/pitch.js?v=20261210080226';
import * as Log from '../engine/log.js?v=20261210080226';
import * as S from '../engine/store.js?v=20261210080226';
import { app, esc } from './ui.js?v=20261210080226';
import { C as Co, manifest, tokenizer, library } from '../engine/course.js?v=20261210080226';
const { LIBRARY, loadLibrary } = await library();
const { GRAMMAR, plain, loadGrammar } = Co;

const sentencesOf = text => text.split(/(?<=[。！？])\s*|\n+/).map(x => x.replace(/^[「」\s]+|[「」\s]+$/g, '')).filter(x => x.length > 3);
const SOURCES = {
  grammar: ['Grammar examples', () => GRAMMAR.flatMap(g => g.x.map(([ja, en]) => ({ ja: plain(ja), en, from: g.t })))],
  texts: ['Graded texts', () => LIBRARY.flatMap(t => sentencesOf(t.text).map(ja => ({ ja, en: '', from: t.title })))],
  saved: ['Sentences from your saved words', () => Object.values(S.state.saved || {}).filter(x => x.s).map(x => ({ ja: x.s, en: '', from: x.w }))],
};

let rec = null, chunks = [], mine = null, stream = null, listener = null;
const Recog = window.SpeechRecognition || window.webkitSpeechRecognition;

/* ---------- Pronunciation check: the browser's speech recognition, compared sound by sound ---------- */
let dictP = null;
const reader = () => dictP ??= Promise.all([tokenizer(), S.allWords()])
  .then(async ([Rd, w]) => ({ Rd, d: await Rd.loadDict(new Set(w.map(x => x.i))) })).catch(e => { dictP = null; throw e; });
const hira = t => t.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** A sentence in kana, by the reader's dictionary: 毎朝走る → まいあさはしる. Punctuation and letters are dropped. */
const tokKana = (Rd, t) => hira(t.read || (t.entry && /[一-鿿々〆ヶ]/.test(t.t) ? Rd.rubyParts(t.t, t.base, t.entry.r).map(([a, b]) => b || a).join('') : t.t)).replace(/[^ぁ-ゖー]/g, '');
function kanaOf({ Rd, d }, text) { return Rd.tokenize(d, text).map(t => tokKana(Rd, t)).join(''); }

/* ---------- Expected pitch (Tokyo accent), word by word ---------- */
const MORA = /.[ゃゅょぁぃぅぇぉゎ]?/g;
const isHigh = (a, i) => a === 0 ? i > 0 : a === 1 ? i === 0 : i > 0 && i < a;
/**
 * Each sound of a sentence with its expected pitch: [{ m, h, up, dn }] or { m, unk } where it can't be marked
 * (a changed verb or adjective form), and { gap } at punctuation. A word in its dictionary form takes its accent;
 * particles and the like after it stay high after a flat (heiban) word and low after a fall.
 */
function sentencePitch({ Rd, d }, text) {
  const out = [], words = []; let after = null;
  const word = (t, e, known) => { words.push({ t: t.t, e, known }); return words.length - 1; };
  for (const t of Rd.tokenize(d, text)) {
    const k = tokKana(Rd, t), mor = k.match(MORA) || [];
    if (!mor.length) { if (/[、。！？!?,.]/.test(t.t)) { out.push({ gap: true }); after = null; } continue; }
    const e = t.entry, gram = e && Rd.isGrammar(e);
    // です has its own fall (で high, す low) after a flat word; other particles just carry the pitch on.
    // Particles and です belong to the word before them: it's the particle that shows a flat word from one falling at its end.
    const w = words.length - 1;
    if (gram && after === 'high' && /^でし?|^です/.test(k) && /^(です|だ)$/.test(e.w)) { mor.forEach((m, i) => out.push({ m, h: i === 0, dn: i === 0, w })); words[w].t += t.t; after = 'low'; continue; }
    if (gram && after) { mor.forEach(m => out.push({ m, h: after === 'high', w })); words[w].t += t.t; continue; }
    if (e && e.a != null && !gram && (t.t === e.w || t.t === t.base || !e.cls)) {
      const a = e.a, wi = word(t, e, true); mor.forEach((m, i) => out.push({ m, h: isHigh(a, i), up: i > 0 && isHigh(a, i) && !isHigh(a, i - 1), dn: a > 0 && i === a - 1, w: wi }));
      after = a === 0 ? 'high' : 'low';
    } else { const wi = word(t, e, false); mor.forEach(m => out.push({ m, unk: true, w: wi })); after = null; }
  }
  out.words = words;
  return out;
}
const pitchHtml = ms => `<span class="pitch sh-pline" lang="ja" role="img" aria-label="Expected pitch, high sounds in brackets: ${esc(ms.map((x, i) => (x.h && !ms[i - 1]?.h ? '［' : '') + (x.m || '、') + (x.h && !ms[i + 1]?.h ? '］' : '')).join(''))}">${ms.map(x => x.gap ? '<span class="gap">　</span>' : `<span class="${x.unk ? 'u' : x.h ? 'h' : 'l'}${x.up ? ' up' : ''}${x.dn ? ' dn' : ''}">${esc(x.m)}</span>`).join('')}</span>`;
/** Which sounds of the target were heard, in order (longest common subsequence): [{ c, ok }]. */
function align(target, heard) {
  const n = target.length, m = heard.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = target[i] === heard[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n) { if (j < m && target[i] === heard[j]) { out.push({ c: target[i], ok: true }); i++; j++; } else if (j < m && L[i][j + 1] >= L[i + 1][j]) j++; else out.push({ c: target[i++], ok: false }); }
  return out;
}
const stop = () => { try { listener?.abort(); } catch { /* ignore */ } listener = null; try { rec?.state === 'recording' && rec.stop(); } catch { /* ignore */ } stream?.getTracks().forEach(t => t.stop()); stream = null; };

export async function shadowPage() {
  await Promise.all([loadGrammar(), loadLibrary()].map(p => p.catch(e => console.error(e))));
  const src = S.state.settings.shadowSrc in SOURCES ? S.state.settings.shadowSrc : 'grammar';
  const list = SOURCES[src][1]();
  let i = Math.min(+S.state.settings.shadowAt || 0, Math.max(0, list.length - 1));
  const canRec = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const paint = () => {
    stop(); mine = null;
    const s = list[i];
    app.innerHTML = `<h1>Shadowing <span class="tag">beta</span></h1>
    <div class="card"><p>Listen, then say the sentence along with it or just after it, copying the rhythm and the rise and fall of the voice.
      Record yourself and compare. Slow it down until you can keep up.</p>
      <label class="small">Sentences from <select id="sh-src">${Object.entries(SOURCES).map(([k, [n]]) => `<option value="${k}"${k === src ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
    ${s ? `<div class="card sh-card"><p class="small muted">${i + 1} of ${list.length}${s.from ? ` · <span lang="ja">${esc(s.from)}</span>` : ''}</p>
      <p class="sh-ja" lang="ja">${esc(s.ja)}</p>${s.en ? `<p class="muted">${esc(s.en)}</p>` : ''}
      <div class="row"><button class="btn primary" data-say="${esc(s.ja)}">🔊 Play</button><button class="btn" data-say="${esc(s.ja)}" data-rate="0.6">🐢 Slower</button><button class="btn" data-say="${esc(s.ja)}" data-rate="0.4">🐌 Very slow</button></div>
      <div class="row">${canRec ? '<button class="btn" id="sh-rec">● Record</button><button class="btn" id="sh-play" disabled>▶ My recording</button>' : '<span class="small muted">Recording needs a browser with microphone access.</span>'}<span class="small" id="sh-msg"></span></div>
      <div id="sh-pa" class="sh-pa"><p class="small muted">Loading the pitch pattern…</p></div>
      ${Recog ? `<div class="row"><button class="btn" id="sh-check">🎤 Check my pronunciation</button></div><div id="sh-fb" class="sh-fb" aria-live="polite"></div>` : ''}
      <div id="sh-pitch" class="sh-pitch" hidden></div>
      <div class="row" style="justify-content:space-between"><button class="btn small" id="sh-prev" ${i ? '' : 'disabled'}>← Previous</button><button class="btn small" id="sh-next" ${i < list.length - 1 ? '' : 'disabled'}>Next →</button></div></div>`
      : `<div class="card"><p class="muted">No sentences here yet. Save words from the <a href="#/read">reader</a> to practice their sentences.</p></div>`}
    <p class="small muted">Your recordings stay on this device and are gone when you leave the page.${Recog ? ' The pronunciation check uses your browser’s speech recognition, which may send the audio to the browser’s maker (Google, in Chrome) to turn it into text.' : ''}</p>`;
    const $ = q => app.querySelector(q), msg = t => { const m = $('#sh-msg'); if (m) m.textContent = t; };
    $('#sh-src').onchange = e => { S.state.settings.shadowSrc = e.target.value; S.state.settings.shadowAt = 0; S.save(); shadowPage(); };
    const go = d => { i += d; S.state.settings.shadowAt = i; S.save(); paint(); };
    if ($('#sh-prev')) { $('#sh-prev').onclick = () => go(-1); $('#sh-next').onclick = () => go(1); }
    const rb = $('#sh-rec');
    if (rb) rb.onclick = async () => {
      if (rec?.state === 'recording') { rec.stop(); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { msg('The microphone is blocked. Allow it in the browser to record.'); return; }
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = async () => {
        stream?.getTracks().forEach(t => t.stop()); stream = null;
        rb.textContent = '● Record again'; rb.classList.remove('danger');
        mine = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        $('#sh-play').disabled = false; msg('');
        try { const curve = await pitchOf(mine); const dict = await reader().catch(() => null); drawPitch($('#sh-pitch'), curve, dict && s.ja ? sentencePitch(dict, s.ja) : null, s.ja); }
        catch (e) { console.error(e); /* no pitch line: still playable */ }
      };
      rec.start(); rb.textContent = '■ Stop'; rb.classList.add('danger'); msg('Recording… say the sentence.');
      setTimeout(() => rec?.state === 'recording' && rec.stop(), 15000);
    };
    const pa = $('#sh-pa');
    if (pa) reader().then(dict => {
      if (!pa.isConnected) return;
      const ms = sentencePitch(dict, s.ja), known = ms.filter(x => x.m && !x.unk).length;
      pa.innerHTML = known ? `<p class="small muted">Expected pitch (Tokyo accent): a line over the high sounds, and a step down where the pitch falls. Grey sounds are word forms the dictionary can't mark.</p>${pitchHtml(ms)}`
        : '<p class="small muted">No pitch pattern for this sentence.</p>';
    }).catch(() => { pa.innerHTML = '<p class="small muted">Couldn’t load the pitch pattern.</p>'; });
    const cb = $('#sh-check');
    if (cb) cb.onclick = async () => {
      if (listener) { listener.stop(); return; }
      const fb = $('#sh-fb'), target = s.ja;
      fb.innerHTML = '<p class="small muted">Loading the dictionary…</p>';
      const dict = await reader().catch(() => null);
      if (!dict) { fb.innerHTML = '<p class="small">Couldn’t load the dictionary. Check the connection.</p>'; return; }
      const want = kanaOf(dict, target);
      const r = listener = new Recog(); r.lang = manifest.voice; r.interimResults = false; r.maxAlternatives = 5;
      let got = false;
      r.onresult = e => {
        got = true;
        const alts = [...e.results[0]].map(a => a.transcript), best = alts.map(t => ({ t, a: align(want, kanaOf(dict, t)) }))
          .sort((x, y) => y.a.filter(c => c.ok).length - x.a.filter(c => c.ok).length)[0];
        const pct = Math.round(100 * best.a.filter(c => c.ok).length / Math.max(1, want.length));
        fb.innerHTML = `<p><b>${pct}%</b> of the sounds recognized. ${pct >= 90 ? 'Very clear!' : pct >= 70 ? 'Good. Listen again to the marked sounds.' : 'Try again, slower, and copy the marked sounds.'}</p>
          <p class="sh-kana" lang="ja">${best.a.map(c => c.ok ? esc(c.c) : `<mark title="Not heard">${esc(c.c)}</mark>`).join('')}</p>
          <p class="small muted">Heard: <span lang="ja">${esc(best.t)}</span></p>`;
      };
      r.onerror = e => { fb.innerHTML = `<p class="small">${e.error === 'not-allowed' ? 'The microphone is blocked. Allow it in the browser to check.' : e.error === 'no-speech' ? 'Nothing was heard. Try again a little louder.' : 'Speech recognition isn’t available right now.'}</p>`; };
      r.onend = () => { listener = null; cb.textContent = '🎤 Check my pronunciation'; cb.classList.remove('danger'); if (!got && !fb.textContent.trim().length) fb.innerHTML = ''; };
      try { r.start(); cb.textContent = '■ Stop'; cb.classList.add('danger'); fb.innerHTML = '<p class="small muted">Listening… say the sentence.</p>'; } catch { listener = null; }
    };
    const pb = $('#sh-play');
    if (pb) pb.onclick = () => { if (mine) { const a = new Audio(URL.createObjectURL(mine)); a.onended = () => URL.revokeObjectURL(a.src); a.play(); } };
  };
  addEventListener('hashchange', stop, { once: true });
  paint();
}

/** The pitch of a recording, cleaned (engine/pitch.js): semitones from your median every 10 ms, null where unvoiced. */
async function pitchOf(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    // Down to about 16 kHz first: pitch needs no more, and YIN's cost grows with the sample rate.
    const step = Math.max(1, Math.floor(buf.sampleRate / 16000)), raw = buf.getChannelData(0), x = new Float32Array(Math.floor(raw.length / step));
    for (let i = 0; i < x.length; i++) { let s = 0; for (let j = 0; j < step; j++) s += raw[i * step + j]; x[i] = s / step; }
    return P.clean(P.track(x, buf.sampleRate / step));
  } finally { ctx.close?.(); }
}
/** A smooth SVG path through points (Catmull-Rom as cubic Béziers). */
const smooth = pts => pts.length < 2 ? '' : pts.map(([x, y], i) => {
  if (!i) return `M${x.toFixed(1)},${y.toFixed(1)}`;
  const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p3 = pts[i + 1] || [x, y];
  const c1 = [p1[0] + (x - p0[0]) / 6, p1[1] + (y - p0[1]) / 6], c2 = [x - (p3[0] - p1[0]) / 6, y - (p3[1] - p1[1]) / 6];
  return `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
}).join('');
const band = v => v >= 80 ? 'good' : v >= 50 ? 'ok' : 'bad';
/**
 * Draw your pitch line over the expected pattern (when there is one), and score each word.
 * expected: sentencePitch's sounds (with .words), or null.
 */
function drawPitch(box, curve, expected, sentence) {
  const { st, voicedFrom, voicedTo } = curve;
  if (voicedFrom < 0) { box.hidden = false; box.innerHTML = '<p class="small">No voice found in the recording. Try again a little closer to the microphone.</p>'; return; }
  const from = Math.max(0, voicedFrom - 10), to = Math.min(st.length - 1, voicedTo + 10), vals = st.filter(v => v != null);
  const lo = Math.min(-3, ...vals) - 1, hi = Math.max(3, ...vals) + 1, W = 600, H = 140;
  const X = i => (i - from) / Math.max(1, to - from) * W, Y = v => H - 12 - (v - lo) / (hi - lo) * (H - 24);
  // Your line, in voiced runs.
  const runs = []; let cur = [];
  for (let i = from; i <= to; i++) { if (st[i] != null) cur.push([X(i), Y(st[i])]); else if (cur.length) { runs.push(cur); cur = []; } }
  if (cur.length) runs.push(cur);
  const units = expected ? expected.filter(x => x.gap || x.m).map(x => x.gap ? { gap: true } : { h: !!x.h, w: x.w, skip: !!x.unk, m: x.m }) : [];
  const res = units.some(u => !u.gap && !u.skip) ? P.score(units, curve) : null;
  let overlay = '', marks = '', words = '';
  if (res) {
    // The expected pattern as steps at your own high and low (the 80th and 20th percentiles of your line).
    const sorted = [...vals].sort((a, b) => a - b), hv = sorted[Math.floor(sorted.length * 0.8)], lv = sorted[Math.floor(sorted.length * 0.2)];
    const gap = Math.max(1.5, hv - lv), H_ = (lv + hv) / 2 + gap / 2, L_ = (lv + hv) / 2 - gap / 2;
    overlay = res.units.filter(u => !u.skip).map(u => `<line x1="${X(u.from).toFixed(1)}" x2="${X(u.to).toFixed(1)}" y1="${Y(u.h ? H_ : L_).toFixed(1)}" y2="${Y(u.h ? H_ : L_).toFixed(1)}" class="sh-exp"/>`).join('');
    marks = res.units.map(u => `<text x="${((X(u.from) + X(u.to)) / 2).toFixed(1)}" y="${H - 1}" class="sh-mora${u.skip ? ' u' : ''}" text-anchor="middle">${esc(u.m)}</text>`).join('');
    const ws = expected.words || [];
    words = [...res.words].map(([wi, r]) => `<span class="chip sh-w ${band(r.score)}" lang="ja" title="${r.drop ? (r.drop.got ? 'The fall is there' : 'The fall is missing') : ''}">${esc(ws[wi]?.t || '?')} <b>${r.score}</b>${r.drop && !r.drop.got ? ' <span class="small">↘?</span>' : ''}</span>`).join('');
    // Into the answer log, a word at a time: the score, and the word's accent (for Insights).
    const t = Date.now();
    for (const [wi, r] of res.words) { const w = ws[wi]; if (!w?.e) continue;
      Log.add({ id: S.data.word?.has('word:' + w.e.i) ? 'word:' + w.e.i : 'pitch:' + w.e.w, kind: 'pitch', score: r.score, given: w.t, want: w.e.r, extra: { a: w.e.a, s: sentence.slice(0, 40) }, t }); }
  }
  box.hidden = false;
  box.innerHTML = `${res ? `<p><b>${res.score}</b> / 100 for the rise and fall${res.score >= 80 ? ': close to the pattern.' : res.score >= 50 ? ': partly there. Check the words in red and orange.' : ': quite different from the pattern. Listen again for where the voice drops.'}</p>
      <div class="read-need">${words}</div>` : ''}
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="sh-svg" role="img" aria-label="${res ? `Your pitch line over the expected pattern; overall ${res.score} of 100` : 'Your pitch line'}">
      ${overlay}${runs.map(p => `<path d="${smooth(p)}" class="sh-line"/>`).join('')}${marks}</svg>
    <p class="small muted">${res ? 'Your voice is the line; the expected pattern is the grey steps, set at your own high and low. Each word is scored on whether its high sounds are higher than its low ones (most of all, the drop after the accent, ↘), whatever your voice’s range. Where each sound falls is estimated from the rhythm, so a very uneven pace can blur the comparison.' : 'The pitch of your voice (higher up is higher). Listen for where the computer voice drops and check your line drops there too.'}</p>`;
}

/** For tests and checks in the browser console. */
export const internals = { pitchOf, drawPitch, sentencePitch, reader };
