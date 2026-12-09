// General and appearance preferences. They are applied to <html> as data attributes and CSS
// variables, so every page picks them up without re-rendering.
import * as S from './store.js?v=20261209015924';

export const THEMES = { system: 'Ocean (follows my device)', ocean: 'Ocean · shallows (light)', deepsea: 'Ocean · deep sea (dark)', light: 'Paper (plain light)', dark: 'Ink (plain dark)', sepia: 'Sepia (warm paper)', black: 'Black (for OLED screens)', contrast: 'High contrast' };
// Accent color: [for light themes, for dark themes]
export const ACCENTS = {
  ocean: ['Ocean', '#0f6fa5', '#5cc8f0'], indigo: ['Indigo', '#2f4b7c', '#9db8ea'], vermilion: ['Vermilion', '#b8402a', '#ee8a72'], green: ['Pine', '#2f7a55', '#7fcfa3'],
  purple: ['Wisteria', '#6a4c93', '#c3a6ec'], teal: ['Teal', '#1f6f78', '#7fd0d6'], gold: ['Gold', '#8a6414', '#e0bd6a'], pink: ['Sakura', '#a23a6b', '#f09cc3'],
};
export const FONTS = {
  mincho: ['Mincho (printed, with brush strokes)', '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "BIZ UDPMincho", "MS PMincho", serif'],
  textbook: ['Textbook (handwriting style)', '"UD Digi Kyokasho N-R", "UD デジタル 教科書体 N-R", "UD Digi Kyokasho NK-R", "Klee One", "Klee One Zakodou", "Yu Mincho", serif'],
  gothic: ['Gothic (plain)', '"Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif'],
  ud: ['UD Gothic (easy to read)', '"BIZ UDPGothic", "BIZ UDGothic", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif'],
};
export const PAGES = { home: 'Study (flashcards)', learn: 'Learn', read: 'Read', practice: 'Practice', progress: 'Progress', browse: 'Kanji list', sets: 'Study sets', grammar: 'Grammar', quiz: 'Quiz', draw: 'Writing', challenge: 'Challenge' };
// The menu has five sections plus Settings (December 2026). Menus saved before then named single pages, so they start again from these.
const NAV = ['home', 'learn', 'read', 'practice', 'progress'];
export const LOOK_DEFAULTS = { theme: 'system', accent: 'ocean', accentCustom: '#0f6fa5', text: 100, kanjiFont: 'mincho', jpFont: 'gothic', uiFont: 'system', kanjiSize: 100, lineHeight: 'normal', width: 'normal', density: 'comfy', corners: 'round', motion: 'system', keys: 'on', waves: 'on', css: '' };
export const UI_FONTS = { system: ['System (Segoe UI and similar)', '"Segoe UI", system-ui'], serif: ['Serif (bookish)', 'Georgia, Cambria, "Times New Roman"'], readable: ['Wide and clear (Verdana)', 'Verdana, Tahoma'], rounded: ['Rounded', 'ui-rounded, "Arial Rounded MT Bold", "Segoe UI", system-ui'] };
export const LINE_HEIGHTS = { tight: ['Tight', 1.4], normal: ['Normal', 1.55], airy: ['Airy', 1.8] };
/** Parts of the site that can be hidden (Settings → Layout). */
export const PARTS = { fish: 'Your fish (header, cards and level-up messages)', stats: "Today's numbers on the Study page", placement: 'Placement test suggestion', kana: 'Kana starter suggestion', set: 'Study set card on the Study page', tabs: 'Tabs inside Learn, Read and Practice', search: 'Search box in the header', footer: 'Footer' };
export const GENERAL_DEFAULTS = { start: 'home', nav: NAV, navOrder: NAV, hide: [], cardKeys: {}, speech: 'on', rate: 0.9, voice: '', strokeNums: 'on' };
export const look = () => ({ ...LOOK_DEFAULTS, ...S.state.settings.look });
export const general = () => { const g = { ...GENERAL_DEFAULTS, ...S.state.settings.general };
  if (S.state.settings.general?.navV !== 3) g.nav = NAV;
  g.navOrder = [...new Set([...(g.navOrder || []).filter(x => NAV.includes(x)), ...NAV])];
  if (!PAGES[g.start]) g.start = g.start === 'games' ? 'practice' : 'home';
  return g; };
export const NAV_ITEMS = NAV;

export function setLook(key, value) { S.state.settings.look = { ...S.state.settings.look, [key]: value }; S.save(); apply(); }
export function setGeneral(key, value) { S.state.settings.general = { ...S.state.settings.general, [key]: value, ...(key === 'nav' ? { navV: 3 } : {}) }; S.save(); apply(); }
export function resetLook() { const css = S.state.settings.look?.css; delete S.state.settings.look; if (css) S.state.settings.look = { css }; S.save(); apply(); }
// Speech options are shown (and reset) under Readings, so the General reset keeps them.
const SPEECH = ['speech', 'rate', 'voice'];
export function resetGeneral() { const g = S.state.settings.general || {}, keep = Object.fromEntries(SPEECH.filter(k => k in g).map(k => [k, g[k]])); S.state.settings.general = keep; S.save(); apply(); }
export function resetSpeech() { const g = { ...S.state.settings.general }; SPEECH.forEach(k => delete g[k]); S.state.settings.general = g; S.save(); apply(); }

const dark = matchMedia('(prefers-color-scheme: dark)');
export function apply() {
  const L = look(), G = general(), root = document.documentElement;
  const isDark = L.theme === 'dark' || L.theme === 'black' || L.theme === 'deepsea' || (L.theme === 'system' && dark.matches);
  Object.assign(root.dataset, { theme: L.theme, width: L.width, density: L.density, corners: L.corners, motion: L.motion, keys: L.keys, speech: G.speech });
  const hex = /^#[0-9a-f]{6}$/i.test(L.accentCustom) ? L.accentCustom : '#0f6fa5';
  const a = L.accent === 'custom' ? ['Custom', hex, `color-mix(in srgb, ${hex} 55%, white)`] : ACCENTS[L.accent] || ACCENTS.indigo, ai = L.theme === 'contrast' ? '#0a2a8a' : isDark ? a[2] : a[1];
  root.style.setProperty('--ai', ai);
  root.style.setProperty('--ai-soft', `color-mix(in srgb, ${ai} ${isDark ? 22 : 13}%, var(--card))`);
  root.style.setProperty('--jp-serif', (FONTS[L.kanjiFont] || FONTS.mincho)[1]);
  root.style.setProperty('--jp', (FONTS[L.jpFont] || FONTS.gothic)[1]);
  // The textbook font: a device without a textbook-style font downloads Klee One from fonts/, only the slices it needs.
  if ((L.kanjiFont === 'textbook' || L.jpFont === 'textbook') && !document.getElementById('klee')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" id="klee" href="fonts/klee.css?v=1">');
  root.style.fontSize = `${Math.min(140, Math.max(80, +L.text || 100))}%`;
  root.style.setProperty('--ui-font', (UI_FONTS[L.uiFont] || UI_FONTS.system)[1]);
  root.style.setProperty('--lh', (LINE_HEIGHTS[L.lineHeight] || LINE_HEIGHTS.normal)[1]);
  root.style.setProperty('--kscale', Math.min(1.5, Math.max(0.6, (+L.kanjiSize || 100) / 100)));
  root.dataset.waves = L.waves; root.dataset.hide = (G.hide || []).join(' ');
  // Your own CSS, last, so it wins.
  let css = document.getElementById('usercss'); if (!css) { css = document.createElement('style'); css.id = 'usercss'; document.head.append(css); }
  css.textContent = String(L.css || '').slice(0, 20000);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', ai);
  // Menu: show only the chosen items (Settings always stays, so it can't be lost).
  const nav = document.querySelector('header nav');
  if (nav) { const by = id => [...nav.children].find(el => (el.hash.slice(2) || 'home') === id); [...G.navOrder, 'settings'].forEach(id => { const el = by(id); if (el) nav.append(el); }); }
  document.querySelectorAll('header nav a').forEach(el => { const id = el.hash.slice(2) || 'home'; el.hidden = id !== 'settings' && !G.nav.includes(id); });
}
dark.addEventListener('change', apply);

/** Flashcard keys you chose (single keys, lower case), on top of the built-in ones. */
export const CARD_KEYS = { flip: 'Show answer', again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };
export const cardKeys = () => general().cardKeys || {};
/** All your preferences as a file, and back (progress is not included). */
export const SETTINGS_KEYS = ['look', 'general', 'newPerDay', 'retention', 'writing', 'furigana', 'hiraganaOn', 'difficulty', 'counts', 'readSize', 'readRate', 'readVertical', 'srs', 'minutes', 'words', 'listening'];
export function exportSettings() { const s = S.state.settings; return JSON.stringify({ zakodouSettings: 1, ...Object.fromEntries(SETTINGS_KEYS.filter(k => k in s).map(k => [k, s[k]])) }, null, 1); }
export function importSettings(text) {
  const x = JSON.parse(text); if (!x || x.zakodouSettings !== 1) throw new Error('That file is not a Zakodou settings file.');
  for (const k of SETTINGS_KEYS) if (k in x) S.state.settings[k] = x[k];
  S.save(); apply();
}
