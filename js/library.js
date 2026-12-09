// Short graded texts for the reader, written for Zakodou (free to use with the site). Easiest first.
// Your own texts are kept on this device (see pages/read.js); native material only comes in that way.
// The first few N5 and N4 texts are here; the rest are in data/texts/<level>.json, loaded when the reader opens (loadLibrary).
// A text can have comprehension questions: qs: [{ q, o: [options, the right one first], a: 0 }] (options are shuffled when shown).
export const TEXT_FILES = ['N5', 'N4', 'N3', 'N2', 'N1'];
const files = {};
/** Add the texts from the level files to LIBRARY (once; safe to call often). */
export const loadLibrary = () => Promise.all(TEXT_FILES.map(lv => files[lv] ??= fetch(new URL(`../data/texts/${lv}.json`, import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`Could not load the ${lv} texts (${r.status})`); return r.json(); })
  .then(list => { for (const t of list) if (!LIBRARY.some(x => x.id === t.id)) LIBRARY.push(t); })
  .catch(e => { delete files[lv]; throw e; }))).then(() => LIBRARY);
export const LIBRARY = [
  { id: 'lib1', level: 'N5', title: 'わたしの一日', en: 'My day', text:
`わたしは毎朝六時に起きます。顔を洗って、朝ごはんを食べます。朝ごはんはパンとたまごです。
七時半に家を出ます。駅まで歩いて、電車で学校へ行きます。学校で日本語を勉強します。
昼ごはんは友達と食べます。午後は図書館で本を読みます。
夜、家に帰って、テレビを見ます。十一時に寝ます。` },
  { id: 'lib2', level: 'N5', title: '週末', en: 'The weekend', text:
`土曜日は天気がよかったです。友達と山へ行きました。山の上はとても静かでした。
お弁当を食べて、写真をたくさん撮りました。
日曜日は雨でした。家で音楽を聞いて、手紙を書きました。
来週の週末は海へ行きたいです。` },
  { id: 'lib3', level: 'N5', title: '新しい店', en: 'A new shop', text:
`駅の前に新しい店ができました。小さい店ですが、パンとコーヒーがおいしいです。
きのう、母と一緒にその店へ行きました。店の人はとても親切でした。
わたしはコーヒーを飲みました。母は紅茶を飲みました。
少し高いですが、また行きたいです。` },
  { id: 'lib4', level: 'N4', title: '日本語の勉強', en: 'Studying Japanese', text:
`日本語を勉強し始めてから、一年になります。最初はひらがなとカタカナを覚えるのが大変でした。
今は漢字を毎日十個ぐらい練習しています。漢字は難しいですが、意味がわかると、とても面白いです。
先月、初めて日本人の友達に手紙を書きました。友達はすぐ返事をくれました。
いつか日本へ行って、いろいろな町を見たいと思っています。` },
  { id: 'lib5', level: 'N4', title: '駅で道を聞く', en: 'Asking the way at the station', text:
`「すみません、市役所へはどう行けばいいですか。」
「市役所ですか。この道をまっすぐ行って、二つ目の信号を右に曲がってください。」
「歩いて何分ぐらいかかりますか。」
「十五分ぐらいですね。バスなら五分で着きますよ。バス乗り場はあそこです。」
「ありがとうございます。じゃあ、バスで行きます。」` },
  { id: 'lib6', level: 'N4', title: '夏祭り', en: 'The summer festival', text:
`八月の終わりに、町で夏祭りがありました。たくさんの人がゆかたを着て、集まっていました。
道の両側には店が並んでいて、焼きそばやかき氷を売っていました。
夜になると、川の上に花火が上がりました。空がいろいろな色になって、とてもきれいでした。
子どもたちは大きな声で喜んでいました。来年も必ず来ようと思いました。` },
];
