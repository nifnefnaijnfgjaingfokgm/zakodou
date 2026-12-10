// Fitting FSRS to your reviews, from Settings → Flashcards: runs engine/fit.js and shows the result.
// Loaded only when "Fit now" is pressed.
import * as S from '../engine/store.js?v=20261210080226';
import * as R from '../engine/srs.js?v=20261210080226';
import { app, num } from './ui.js?v=20261210080226';

const pc = v => (v * 100).toFixed(1) + '%';
/** A small table of the fit, before and after, on the cards it fitted on and the ones held back. */
function fitTable(r) {
  const row = (name, a, b) => `<tr><th scope="row">${name}</th><td>${a}</td><td>${b}</td></tr>`;
  return `<table class="fit"><thead><tr><th></th><th>Default weights</th><th>Fitted to you</th></tr></thead><tbody>
    ${row('Log loss, held-out cards', r.before.loss.toFixed(3), r.after.loss.toFixed(3))}
    ${row('RMSE, held-out cards', pc(r.before.rmse), pc(r.after.rmse))}
    ${row('Log loss, all cards (fitted on them)', r.train.before.loss.toFixed(3), r.train.after.loss.toFixed(3))}
    ${row('Predicted recall vs. actual, held out', `${pc(r.before.predicted)} vs. ${pc(r.before.actual)}`, `${pc(r.after.predicted)} vs. ${pc(r.after.actual)}`)}
  </tbody></table>`;
}

/** Run the fit and show it in out; offer to use the weights when they predict held-out cards better. */
export async function runFit({ $, s, out, msg, fitText }) {
  const go = $('#fit-go'); go.disabled = true; out.innerHTML = '<p>Replaying your reviews… <progress id="fit-p" max="1" value="0"></progress></p>';
  try {
    const Fit = await import('../engine/fit.js?v=20261210080226');
    const sched = await R.fsrsScheduler(+s.retention || 0.9), defaults = await R.fsrsDefaults();
    const r = await Fit.fit({ sched, defaults, cards: S.state.cards, onProgress: f => { const p = app.querySelector('#fit-p'); if (p) p.value = f; } });
    if (r.reason === 'few') {
      out.innerHTML = `<p>Not enough yet: ${num(r.data.used)} reviews of ${num(r.data.cards.length)} cards you started here can be replayed (it needs ${Fit.MIN_REVIEWS} reviews and ${Fit.MIN_CARDS} cards).${r.data.skipped ? ` ${num(r.data.skipped)} more are on cards whose early reviews aren't kept, so they can't be used.` : ''} Keep reviewing and try again later.</p>`;
    } else if (!r.ok) {
      out.innerHTML = `${fitTable(r)}<p>The default weights still predicted your held-out cards as well or better, so nothing changed. That's common with a few hundred reviews; try again after more.</p>`;
    } else {
      out.innerHTML = `${fitTable(r)}<p>Fitted weights predicted held-out cards better than the defaults (${r.folds}-fold cross-validation, ${num(r.after.n)} predictions, ${r.secs.toFixed(0)} s). <button class="btn small primary" id="fit-use">Use them</button></p>`;
      $('#fit-use').onclick = async () => {
        s.fsrsW = { w: r.weights, at: Date.now(), reviews: r.data.used, cards: r.data.cards.length, test: r.after.n, before: r.before.loss, after: r.after.loss, rmseBefore: r.before.rmse, rmseAfter: r.after.rmse };
        S.save(); await S.makeScheduler(); $('#fit-off').hidden = false; out.innerHTML = fitText(s.fsrsW); msg('Fitted FSRS weights in use. Intervals change from your next review of each card.');
      };
    }
  } catch (e) { console.error(e); out.innerHTML = '<p class="bad">The fit stopped with an error, so nothing changed.</p>'; }
  go.disabled = false;
}
