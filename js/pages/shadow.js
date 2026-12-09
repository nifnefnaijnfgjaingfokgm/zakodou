// Shadowing: hear a sentence (normal or slow), record yourself saying it, then play both and look at the
// pitch of your voice. Loaded only when the page opens. The recording never leaves the device.
// (The browser's speech voice can't be recorded, so only your own pitch line is drawn; compare by ear.)
import * as S from '../store.js?v=20261209153212';
import { GRAMMAR, plain, loadGrammar } from '../grammar.js?v=20261209153212';
import { LIBRARY, loadLibrary } from '../library.js?v=20261209153212';
import { app, esc } from './ui.js?v=20261209153212';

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
const reader = () => dictP ??= Promise.all([import('../reader.js?v=20261209153212'), S.allWords()])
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
  const out = []; let after = null;
  for (const t of Rd.tokenize(d, text)) {
    const k = tokKana(Rd, t), mor = k.match(MORA) || [];
    if (!mor.length) { if (/[、。！？!?,.]/.test(t.t)) { out.push({ gap: true }); after = null; } continue; }
    const e = t.entry, gram = e && Rd.isGrammar(e);
    // です has its own fall (で high, す low) after a flat word; other particles just carry the pitch on.
    if (gram && after === 'high' && /^でし?|^です/.test(k) && /^(です|だ)$/.test(e.w)) { mor.forEach((m, i) => out.push({ m, h: i === 0, dn: i === 0 })); after = 'low'; continue; }
    if (gram && after) { mor.forEach(m => out.push({ m, h: after === 'high' })); continue; }
    if (e && e.a != null && !gram && (t.t === e.w || t.t === t.base || !e.cls)) {
      const a = e.a; mor.forEach((m, i) => out.push({ m, h: isHigh(a, i), up: i > 0 && isHigh(a, i) && !isHigh(a, i - 1), dn: a > 0 && i === a - 1 }));
      after = a === 0 ? 'high' : 'low';
    } else { mor.forEach(m => out.push({ m, unk: true })); after = null; }
  }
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
        try { drawPitch($('#sh-pitch'), await pitchOf(mine)); } catch { /* no pitch line: still playable */ }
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
      const r = listener = new Recog(); r.lang = 'ja-JP'; r.interimResults = false; r.maxAlternatives = 5;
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

/** The pitch of a recording, in Hz every 20 ms (0 where there's no voice), by autocorrelation. */
async function pitchOf(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer()), x = buf.getChannelData(0), rate = buf.sampleRate;
    const win = Math.round(rate * 0.04), hop = Math.round(rate * 0.02), minLag = Math.floor(rate / 500), maxLag = Math.ceil(rate / 70), out = [];
    for (let s = 0; s + win + maxLag < x.length; s += hop) {
      let energy = 0; for (let j = 0; j < win; j++) energy += x[s + j] * x[s + j];
      if (energy / win < 1e-4) { out.push(0); continue; }
      let best = 0, lag = 0;
      for (let L = minLag; L <= maxLag; L++) {
        let r = 0; for (let j = 0; j < win; j++) r += x[s + j] * x[s + j + L];
        if (r > best) { best = r; lag = L; }
      }
      out.push(best / energy > 0.5 && lag ? rate / lag : 0);
    }
    return out;
  } finally { ctx.close?.(); }
}
/** Draw the pitch line: higher is higher pitch; gaps are silence. */
function drawPitch(box, hz) {
  const voiced = hz.filter(Boolean); if (voiced.length < 3) { box.hidden = true; return; }
  const lo = Math.min(...voiced), hi = Math.max(...voiced), W = 600, H = 120, y = f => H - 10 - (Math.log(f / lo) / Math.log(Math.max(hi / lo, 1.2))) * (H - 20);
  const segs = []; let cur = [];
  hz.forEach((f, n) => { if (f) cur.push(`${(n / (hz.length - 1) * W).toFixed(1)},${y(f).toFixed(1)}`); else if (cur.length) { segs.push(cur); cur = []; } });
  if (cur.length) segs.push(cur);
  box.hidden = false;
  box.innerHTML = `<p class="small muted">The pitch of your voice (higher up is higher). Japanese words rise and fall on set syllables; listen for where the computer voice drops, and check your line drops there too.</p>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Pitch line of your recording">${segs.map(p => `<polyline points="${p.join(' ')}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>`;
}
