// Kana for the kana starter: hiragana, then katakana. Each in the usual teaching order: the basic 46,
// then voiced (が, ぱ), then combined (きゃ). Romaji is Hepburn. Item ids are "kana:あ" (see items.js).
const BASIC = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
const BASIC_R = 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ');
const VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ';
const VOICED_R = 'ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po'.split(' ');
const COMBINED_R = 'kya kyu kyo sha shu sho cha chu cho nya nyu nyo hya hyu hyo mya myu myo rya ryu ryo gya gyu gyo ja ju jo bya byu byo pya pyu pyo'.split(' ');
const COMBINED = [...'きしちにひみりぎじびぴ'].flatMap(c => [...'ゃゅょ'].map(s => c + s));
const kata = s => s.replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));

const groups = [['basic', [...BASIC], BASIC_R], ['voiced', [...VOICED], VOICED_R], ['combined', COMBINED, COMBINED_R]];
/** [{ c: 'あ', r: 'a', script: 'hiragana' | 'katakana', group: 'basic' | 'voiced' | 'combined', n }] in teaching order. */
export const KANA = ['hiragana', 'katakana'].flatMap(script => groups.flatMap(([group, cs, rs]) =>
  cs.map((c, i) => ({ c: script === 'katakana' ? kata(c) : c, r: rs[i], script, group }))))
  .map((k, n) => ({ ...k, n }));
export const kanaBy = new Map(KANA.map(k => [k.c, k]));
export const GROUP_NAMES = { basic: 'Basic', voiced: 'With ゛ and ゜', combined: 'Combined (ゃ ゅ ょ)' };
