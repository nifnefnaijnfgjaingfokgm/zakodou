// Short graded texts for the reader, written for Zakodou (free to use with the site). Easiest first.
// Your own texts are kept on this device (see pages/read.js); native material only comes in that way.
// The first few N5 and N4 texts are here; the rest are in data/texts/<level>.json, loaded when the reader opens (loadLibrary).
// genre: story, dialog, manga, news, notice, email (messages and letters), essay or diary. A manga text has panels
// separated by blank lines, "name：words" lines for speech, and scenes: a backdrop for each panel (see pages/read.js).
// A text can have comprehension questions: qs: [{ q, o: [options, the right one first], a: 0 }] (options are shuffled when shown).
export const TEXT_FILES = ['N5', 'N4', 'N3', 'N2', 'N1'];
const files = {};
/** Add the texts from the level files to LIBRARY (once; safe to call often). */
export const loadLibrary = () => Promise.all(TEXT_FILES.map(lv => files[lv] ??= fetch(new URL(`../../data/texts/${lv}.json`, import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`Could not load the ${lv} texts (${r.status})`); return r.json(); })
  .then(list => { for (const t of list) if (!LIBRARY.some(x => x.id === t.id)) LIBRARY.push(t); })
  .catch(e => { delete files[lv]; throw e; }))).then(() => LIBRARY);
export const LIBRARY = [
  { id: 'lib1', level: 'N5', genre: 'story', title: 'わたしの一日', en: 'My day', text:
`わたしは毎朝六時に起きます。顔を洗って、朝ごはんを食べます。朝ごはんはパンとたまごです。
七時半に家を出ます。駅まで歩いて、電車で学校へ行きます。学校で日本語を勉強します。
昼ごはんは友達と食べます。午後は図書館で本を読みます。
夜、家に帰って、テレビを見ます。十一時に寝ます。`, qs: [{"q": "What does the writer have for breakfast?", "o": ["Bread and eggs", "Rice and fish", "Nothing"], "a": 0}, {"q": "How does the writer get to school?", "o": ["Walks to the station, then takes the train", "By bus", "By bicycle"], "a": 0}, {"q": "What does the writer do in the afternoon?", "o": ["Reads books at the library", "Watches TV", "Eats with friends"], "a": 0}] },
  { id: 'lib2', level: 'N5', genre: 'diary', title: '週末', en: 'The weekend', text:
`土曜日は天気がよかったです。友達と山へ行きました。山の上はとても静かでした。
お弁当を食べて、写真をたくさん撮りました。
日曜日は雨でした。家で音楽を聞いて、手紙を書きました。
来週の週末は海へ行きたいです。`, qs: [{"q": "What did the writer do on Saturday?", "o": ["Went to the mountains with a friend", "Went to the sea", "Stayed home"], "a": 0}, {"q": "What was the weather like on Sunday?", "o": ["Rainy", "Sunny", "Snowy"], "a": 0}, {"q": "Where does the writer want to go next weekend?", "o": ["To the sea", "To the mountains again", "To a new shop"], "a": 0}] },
  { id: 'lib3', level: 'N5', genre: 'story', title: '新しい店', en: 'A new shop', text:
`駅の前に新しい店ができました。小さい店ですが、パンとコーヒーがおいしいです。
きのう、母と一緒にその店へ行きました。店の人はとても親切でした。
わたしはコーヒーを飲みました。母は紅茶を飲みました。
少し高いですが、また行きたいです。`, qs: [{"q": "Where is the new shop?", "o": ["In front of the station", "Next to the school", "Inside the writer's house"], "a": 0}, {"q": "What did the mother drink?", "o": ["Black tea", "Coffee", "Water"], "a": 0}, {"q": "What does the writer think of the prices?", "o": ["A little expensive, but worth going again", "Very cheap", "Too expensive to go again"], "a": 0}] },
  { id: 'lib4', level: 'N4', genre: 'essay', title: '日本語の勉強', en: 'Studying Japanese', text:
`日本語を勉強し始めてから、一年になります。最初はひらがなとカタカナを覚えるのが大変でした。
今は漢字を毎日十個ぐらい練習しています。漢字は難しいですが、意味がわかると、とても面白いです。
先月、初めて日本人の友達に手紙を書きました。友達はすぐ返事をくれました。
いつか日本へ行って、いろいろな町を見たいと思っています。`, qs: [{"q": "How long has the writer studied Japanese?", "o": ["One year", "One month", "Ten years"], "a": 0}, {"q": "How many kanji does the writer practice a day?", "o": ["About ten", "About one hundred", "Only on weekends"], "a": 0}, {"q": "What happened last month?", "o": ["The writer wrote a letter to a Japanese friend and got a quick reply", "The writer went to Japan", "The writer stopped studying kanji"], "a": 0}] },
  { id: 'lib5', level: 'N4', genre: 'dialog', title: '駅で道を聞く', en: 'Asking the way at the station', text:
`「すみません、市役所へはどう行けばいいですか。」
「市役所ですか。この道をまっすぐ行って、二つ目の信号を右に曲がってください。」
「歩いて何分ぐらいかかりますか。」
「十五分ぐらいですね。バスなら五分で着きますよ。バス乗り場はあそこです。」
「ありがとうございます。じゃあ、バスで行きます。」`, qs: [{"q": "Where does the person want to go?", "o": ["The city hall", "The station", "A bus company"], "a": 0}, {"q": "How do you walk there?", "o": ["Straight, then right at the second traffic light", "Left at the first corner", "Across the bridge"], "a": 0}, {"q": "How will the person go in the end?", "o": ["By bus, about five minutes", "On foot, about fifteen minutes", "By taxi"], "a": 0}] },
  { id: 'lib6', level: 'N4', genre: 'diary', title: '夏祭り', en: 'The summer festival', text:
`八月の終わりに、町で夏祭りがありました。たくさんの人がゆかたを着て、集まっていました。
道の両側には店が並んでいて、焼きそばやかき氷を売っていました。
夜になると、川の上に花火が上がりました。空がいろいろな色になって、とてもきれいでした。
子どもたちは大きな声で喜んでいました。来年も必ず来ようと思いました。`, qs: [{"q": "When was the festival?", "o": ["At the end of August", "In early July", "In winter"], "a": 0}, {"q": "What were the stalls selling?", "o": ["Yakisoba and shaved ice", "Clothes and yukata", "Fireworks"], "a": 0}, {"q": "Where were the fireworks?", "o": ["Over the river", "Over the mountain", "In the park"], "a": 0}] },
];
