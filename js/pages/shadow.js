// Shadowing: hear a sentence (normal or slow), record yourself saying it, then play both and look at the
// pitch of your voice. Loaded only when the page opens. The recording never leaves the device.
// (The browser's speech voice can't be recorded, so only your own pitch line is drawn; compare by ear.)
import * as S from '../store.js?v=20261209021110';
import { GRAMMAR, plain, loadGrammar } from '../grammar.js?v=20261209021110';
import { LIBRARY, loadLibrary } from '../library.js?v=20261209021110';
import { app, esc } from './ui.js?v=20261209021110';

const sentencesOf = text => text.split(/(?<=[。！？])\s*|\n+/).map(x => x.replace(/^[「」\s]+|[「」\s]+$/g, '')).filter(x => x.length > 3);
const SOURCES = {
  grammar: ['Grammar examples', () => GRAMMAR.flatMap(g => g.x.map(([ja, en]) => ({ ja: plain(ja), en, from: g.t })))],
  texts: ['Graded texts', () => LIBRARY.flatMap(t => sentencesOf(t.text).map(ja => ({ ja, en: '', from: t.title })))],
  saved: ['Sentences from your saved words', () => Object.values(S.state.saved || {}).filter(x => x.s).map(x => ({ ja: x.s, en: '', from: x.w }))],
};

let rec = null, chunks = [], mine = null, stream = null;
const stop = () => { try { rec?.state === 'recording' && rec.stop(); } catch { /* ignore */ } stream?.getTracks().forEach(t => t.stop()); stream = null; };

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
      <div id="sh-pitch" class="sh-pitch" hidden></div>
      <div class="row" style="justify-content:space-between"><button class="btn small" id="sh-prev" ${i ? '' : 'disabled'}>← Previous</button><button class="btn small" id="sh-next" ${i < list.length - 1 ? '' : 'disabled'}>Next →</button></div></div>`
      : `<div class="card"><p class="muted">No sentences here yet. Save words from the <a href="#/read">reader</a> to practice their sentences.</p></div>`}
    <p class="small muted">Your recordings stay on this device and are gone when you leave the page.</p>`;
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
