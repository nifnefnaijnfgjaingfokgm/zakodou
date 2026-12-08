// Grammar points, written for Zakodou. The first N5–N4 lessons are here; the rest (more N5–N4, and N3 and above) are in
// data/grammar/<level>.json and load when needed (loadGrammar). Each: id (item "grammar:<id>"), lv, t (the pattern), m (meaning), e (how it works),
// x (examples: Japanese with the grammar in 【】, and English), re (how to spot it in the reader, or null for
// particles too common to mark). In the data files: f (what it attaches to), c (look-alikes and how they differ), and
// chk (the reference sites it was checked against). Fill-in-the-blank cards hide the 【】 part.
export const GRAMMAR = [
  // ---------- N5: sentences and particles
  { id: 'wa', lv: 'N5', t: 'は', m: 'topic marker', e: 'Marks what the sentence is about. Written は, said "wa".', x: [['わたし【は】学生です。', 'I am a student.'], ['今日【は】暑いですね。', "It's hot today, isn't it."]], re: null },
  { id: 'desu', lv: 'N5', t: 'Noun + です', m: 'is / am / are (polite)', e: 'Ends a polite sentence about what something is. Past: でした; negative: ではありません (じゃないです in speech).', x: [['これは本【です】。', 'This is a book.'], ['きのうは雨【でした】。', 'Yesterday it was rainy.']], re: 'です|でした' },
  { id: 'janai', lv: 'N5', t: 'じゃない / ではありません', m: 'is not', e: 'The negative of です. ではありません is more formal; じゃないです is everyday speech.', x: [['わたしは先生【じゃない】です。', "I'm not a teacher."], ['これは水【ではありません】。', 'This is not water.']], re: 'じゃない|ではありません|ではない' },
  { id: 'ka', lv: 'N5', t: '～か', m: 'question marker', e: 'At the end of a sentence, turns it into a question. No question mark is needed.', x: [['学生です【か】。', 'Are you a student?'], ['どこへ行きます【か】。', 'Where are you going?']], re: '[ますす]か[。？?]' },
  { id: 'no', lv: 'N5', t: 'Noun の Noun', m: "'s / of", e: 'Links two nouns: the first describes the second.', x: [['わたし【の】本', 'my book'], ['日本【の】車', 'a Japanese car']], re: null },
  { id: 'mo', lv: 'N5', t: 'も', m: 'also / too', e: 'Replaces は, が or を to say "also". With a negative: "not either".', x: [['わたし【も】行きます。', "I'm going too."], ['肉【も】魚も食べません。', "I eat neither meat nor fish."]], re: null },
  { id: 'wo', lv: 'N5', t: 'を', m: 'object marker', e: 'Marks what an action is done to. Written を, said "o".', x: [['パン【を】食べます。', 'I eat bread.'], ['音楽【を】聞きます。', 'I listen to music.']], re: null },
  { id: 'ni-time', lv: 'N5', t: 'Time に', m: 'at / on (a time)', e: 'Marks a specific time: a clock time, a day, a month. Not used with words like 今日 or 毎日.', x: [['七時【に】起きます。', 'I get up at seven.'], ['日曜日【に】会いましょう。', "Let's meet on Sunday."]], re: null },
  { id: 'he', lv: 'N5', t: 'Place へ / に', m: 'to (a place)', e: 'The direction of movement. へ is said "e". に works too.', x: [['学校【へ】行きます。', 'I go to school.'], ['日本【に】来ました。', 'I came to Japan.']], re: null },
  { id: 'de-place', lv: 'N5', t: 'Place で', m: 'at / in (where something happens)', e: 'Marks where an action takes place.', x: [['図書館【で】勉強します。', 'I study at the library.'], ['レストラン【で】食べました。', 'We ate at a restaurant.']], re: null },
  { id: 'de-means', lv: 'N5', t: 'Means で', m: 'by / with', e: 'Marks the tool or way something is done.', x: [['電車【で】行きます。', 'I go by train.'], ['はし【で】食べます。', 'I eat with chopsticks.']], re: null },
  { id: 'to', lv: 'N5', t: 'と', m: 'and (nouns) / with', e: 'Joins a complete list of nouns, or says who you do something with.', x: [['パン【と】牛乳', 'bread and milk'], ['友達【と】話しました。', 'I talked with a friend.']], re: null },
  { id: 'ya', lv: 'N5', t: 'や', m: 'and (among others)', e: 'Joins nouns as examples from a longer list.', x: [['本【や】ノートを買いました。', 'I bought books, notebooks and so on.']], re: null },
  { id: 'kara-made', lv: 'N5', t: 'から / まで', m: 'from / until', e: 'から marks a starting point in time or place; まで an end point.', x: [['九時【から】五時【まで】働きます。', 'I work from nine to five.'], ['駅【まで】歩きました。', 'I walked to the station.']], re: 'から.{1,8}まで' },
  { id: 'ga-aru', lv: 'N5', t: 'ある / いる', m: 'there is / to have', e: 'ある for things and plants, いる for people and animals. The thing that exists takes が.', x: [['机の上に本が【あります】。', 'There is a book on the desk.'], ['公園に犬が【います】。', 'There is a dog in the park.']], re: 'あります|ありません|います|いません' },
  { id: 'kosoado', lv: 'N5', t: 'これ・それ・あれ・どれ', m: 'this / that / that over there / which', e: 'こ- is near the speaker, そ- near the listener, あ- far from both, ど- asks which. The same pattern: この/その/あの/どの + noun, ここ/そこ/あそこ/どこ for places.', x: [['【これ】は何ですか。', 'What is this?'], ['【あの】人はだれですか。', 'Who is that person?']], re: null },
  // ---------- N5: verbs and adjectives
  { id: 'masu', lv: 'N5', t: 'Verb + ます', m: 'polite present / future', e: 'The polite form of a verb. Negative ません, past ました, past negative ませんでした.', x: [['毎日コーヒーを飲み【ます】。', 'I drink coffee every day.'], ['あした行き【ません】。', "I won't go tomorrow."]], re: 'ます|ません' },
  { id: 'mashita', lv: 'N5', t: 'Verb + ました', m: 'polite past', e: 'Something that happened. Negative: ませんでした.', x: [['きのう映画を見【ました】。', 'I saw a film yesterday.'], ['朝ごはんを食べ【ませんでした】。', "I didn't eat breakfast."]], re: 'ました|ませんでした' },
  { id: 'mashou', lv: 'N5', t: '～ましょう', m: "let's", e: 'Suggests doing something together. ましょうか asks "shall we / shall I?".', x: [['いっしょに帰り【ましょう】。', "Let's go home together."], ['窓を開け【ましょうか】。', 'Shall I open the window?']], re: 'ましょう' },
  { id: 'masenka', lv: 'N5', t: '～ませんか', m: "won't you? (invitation)", e: 'A polite way to invite someone.', x: [['お茶を飲み【ませんか】。', 'Would you like to have some tea?']], re: 'ませんか' },
  { id: 'tai', lv: 'N5', t: 'Verb stem + たい', m: 'want to', e: 'Your own wish to do something. It ends like an い-adjective: たくない, たかった.', x: [['日本へ行き【たい】です。', 'I want to go to Japan.'], ['何も食べ【たくない】。', "I don't want to eat anything."]], re: 'たい|たくない|たかった' },
  { id: 'te-kudasai', lv: 'N5', t: 'て-form + ください', m: 'please do', e: 'A polite request. ないでください: please don\'t.', x: [['ここに名前を書い【てください】。', 'Please write your name here.'], ['写真を撮ら【ないでください】。', 'Please do not take photos.']], re: '[てで]ください|ないでください' },
  { id: 'te-iru', lv: 'N5', t: 'て-form + いる', m: 'is doing / has done (a state)', e: 'An action going on now, a habit, or a state that continues (結婚している: is married).', x: [['今、雨が降っ【ています】。', "It's raining now."], ['姉は東京に住ん【でいます】。', 'My sister lives in Tokyo.']], re: '[てで]い(る|ます|ません|た)' },
  { id: 'te-and', lv: 'N5', t: 'て-form to join actions', m: 'and then', e: 'Joins actions in the order they happen. Only the last verb shows the tense.', x: [['朝起き【て】、顔を洗います。', 'I get up and wash my face.'], ['駅まで歩い【て】、電車に乗りました。', 'I walked to the station and took the train.']], re: null },
  { id: 'te-mo-ii', lv: 'N5', t: '～てもいい', m: 'may / it\'s all right to', e: 'Gives or asks for permission. ～てもいいですか: may I?', x: [['ここに座っ【てもいい】ですか。', 'May I sit here?'], ['もう帰っ【てもいい】ですよ。', 'You can go home now.']], re: '[てで]もいい' },
  { id: 'tewa-ikenai', lv: 'N5', t: '～てはいけない', m: 'must not', e: 'Says something is not allowed.', x: [['ここでたばこを吸っ【てはいけません】。', 'You must not smoke here.']], re: '[てで]はいけ' },
  { id: 'nai', lv: 'N5', t: 'Verb + ない', m: 'plain negative', e: 'The everyday negative. ～ます → ～ません is polite; ない is casual. Past: なかった.', x: [['肉は食べ【ない】。', "I don't eat meat."], ['きのうは行か【なかった】。', "I didn't go yesterday."]], re: 'ない|なかった' },
  { id: 'ta', lv: 'N5', t: 'Verb + た', m: 'plain past', e: 'The casual past, made like the て-form with た/だ.', x: [['もう宿題をし【た】。', 'I already did my homework.'], ['きのう本を読ん【だ】。', 'I read a book yesterday.']], re: null },
  { id: 'i-adj', lv: 'N5', t: 'い-adjectives', m: 'describing words ending in い', e: 'Change their ending: 高い → 高くない (not), 高かった (was), 高くなかった (wasn\'t), 高くて (and).', x: [['この本は【おもしろい】です。', 'This book is interesting.'], ['きのうは【寒かった】です。', 'Yesterday was cold.']], re: 'かった|くない|くて' },
  { id: 'na-adj', lv: 'N5', t: 'な-adjectives', m: 'describing words used with な', e: 'Take な before a noun (静かな町) and work like nouns at the end: 静かです, 静かでした, 静かじゃない.', x: [['ここは【静か】ですね。', "It's quiet here, isn't it."], ['【きれいな】花ですね。', "What a pretty flower."]], re: null },
  { id: 'ga-suki', lv: 'N5', t: '～が好き / きらい', m: 'like / dislike', e: 'The thing liked takes が. 好き and きらい are な-adjectives.', x: [['わたしは猫【が好き】です。', 'I like cats.'], ['野菜【がきらい】です。', "I don't like vegetables."]], re: 'が(大)?好き|がきらい' },
  { id: 'ga-jouzu', lv: 'N5', t: '～が上手 / 下手', m: 'good at / bad at', e: 'Used about other people\'s skills (about yourself, 得意 sounds less like boasting).', x: [['田中さんは歌【が上手】です。', 'Ms Tanaka is good at singing.']], re: 'が上手|が下手' },
  { id: 'kara-because', lv: 'N5', t: '～から', m: 'because / so', e: 'After a reason: (reason) から (result).', x: [['雨だ【から】、家にいます。', "It's raining, so I'm staying home."], ['眠い【から】、寝ます。', "I'm sleepy, so I'll go to bed."]], re: '[だいすた]から[、,]' },
  { id: 'ga-but', lv: 'N5', t: '～が (but)', m: 'but', e: 'Joins two contrasting sentences, a little formal. Also softens a lead-in: すみませんが...', x: [['高いです【が】、おいしいです。', "It's expensive, but it's good."]], re: '(です|ます)が[、,]' },
  { id: 'demo', lv: 'N5', t: 'でも / しかし', m: 'but / however', e: 'At the start of a sentence. でも is everyday; しかし is written and formal.', x: [['行きたいです。【でも】、時間がありません。', "I want to go. But I don't have time."]], re: '^でも|。でも|しかし' },
  { id: 'mae-ato', lv: 'N5', t: '～前に / ～後で', m: 'before / after', e: 'Dictionary form + 前に (before doing); た-form + 後で (after doing). Noun + の前に / の後で.', x: [['寝る【前に】歯をみがきます。', 'I brush my teeth before going to bed.'], ['食べた【後で】、散歩します。', 'After eating, I take a walk.']], re: '前に|後で|あとで' },
  { id: 'tsumori', lv: 'N5', t: '～つもり', m: 'plan to / intend to', e: 'Dictionary form + つもりです: something you have decided to do.', x: [['来年、日本へ行く【つもり】です。', "I'm planning to go to Japan next year."]], re: 'つもり' },
  { id: 'ni-iku', lv: 'N5', t: 'Verb stem + に行く', m: 'go to do', e: 'The purpose of going (or coming, returning): 見に行く, 食べに来る.', x: [['映画を見【に行き】ました。', 'I went to see a film.'], ['昼ごはんを食べ【に帰ります】。', "I'm going home to have lunch."]], re: '.に(行|来|帰|いき|き)' },
  { id: 'tari', lv: 'N5', t: '～たり～たりする', m: 'do things like ... and ...', e: 'Lists a few example actions out of many.', x: [['週末は本を読ん【だり】、映画を見【たり】します。', 'At weekends I do things like reading and watching films.']], re: '[ただ]り.{0,14}[ただ]り(する|します|した)' },
  { id: 'hou-ga-ii', lv: 'N5', t: '～ほうがいい', m: 'had better / should', e: 'Advice. た-form + ほうがいい; ない-form + ほうがいい for "had better not".', x: [['早く寝た【ほうがいい】ですよ。', "You'd better go to bed early."], ['あまり飲まない【ほうがいい】。', "You'd better not drink much."]], re: 'ほうがいい' },
  { id: 'mada-mou', lv: 'N5', t: 'もう / まだ', m: 'already / not yet, still', e: 'もう + past: already. まだ + negative: not yet. まだ + positive: still.', x: [['【もう】昼ごはんを食べました。', "I've already had lunch."], ['【まだ】読んでいません。', "I haven't read it yet."]], re: null },
  { id: 'deshou', lv: 'N5', t: '～でしょう', m: 'probably / right?', e: 'A guess about what is likely, or (with rising tone) checking the listener agrees.', x: [['あしたは雨【でしょう】。', 'It will probably rain tomorrow.']], re: 'でしょう|だろう' },
  { id: 'counters', lv: 'N5', t: 'Counters', m: 'counting things', e: 'Numbers take a counter for the kind of thing: 一つ, 二つ (general), 一人, 二人 (people), 一枚 (flat things), 一本 (long things), 一匹 (small animals).', x: [['りんごを【三つ】ください。', 'Three apples, please.'], ['学生が【五人】います。', 'There are five students.']], re: null },
  // ---------- N4
  { id: 'potential', lv: 'N4', t: 'Potential form', m: 'can / be able to', e: 'Ichidan verbs: る → られる (見られる). Godan: change u to e + る (書く → 書ける). する → できる, 来る → 来られる. The thing you can do often takes が.', x: [['漢字が読【める】。', 'I can read kanji.'], ['日本語が話【せます】か。', 'Can you speak Japanese?']], re: '[えけげせてねべめれ]る|られる|できる|[えけげせてねべめれ]ます' },
  { id: 'koto-ga-dekiru', lv: 'N4', t: '～ことができる', m: 'can / be able to', e: 'Dictionary form + ことができる: a more formal way to say what is possible.', x: [['ここで泳ぐ【ことができます】。', 'You can swim here.']], re: 'ことができ' },
  { id: 'koto-ga-aru', lv: 'N4', t: '～たことがある', m: 'have done (before)', e: 'た-form + ことがある: something you have experienced.', x: [['富士山に登っ【たことがあります】。', "I've climbed Mt Fuji."], ['すしを食べ【たことがない】。', "I've never eaten sushi."]], re: '[ただ]ことがあ|[ただ]ことがな' },
  { id: 'volitional', lv: 'N4', t: 'Volitional (～よう / ～おう)', m: "let's (casual) / I'll", e: 'Ichidan: る → よう. Godan: u → o + う (行く → 行こう). With と思う: "I am thinking of doing".', x: [['いっしょに帰【ろう】。', "Let's go home together."], ['日本語を勉強し【ようと思って】います。', "I'm thinking of studying Japanese."]], re: '[こごそとのぼもろお]う[。と]|よう[。と]' },
  { id: 'to-omou', lv: 'N4', t: '～と思う', m: 'I think that', e: 'Plain form + と思う: your opinion or guess.', x: [['あしたは晴れる【と思います】。', 'I think it will be sunny tomorrow.']], re: 'と思' },
  { id: 'to-iu', lv: 'N4', t: '～と言う / ～という', m: 'say that / called', e: 'Quotes what someone said; という links a name to what it names (さくらという店: a shop called Sakura).', x: [['先生は来ない【と言いました】。', 'The teacher said she isn\'t coming.'], ['「さくら」【という】店', 'a shop called "Sakura"']], re: 'と言|という|っていう' },
  { id: 'tara', lv: 'N4', t: '～たら', m: 'if / when', e: 'た-form + ら. A condition, or "when (this happens), then".', x: [['雨が降っ【たら】、行きません。', "If it rains, I won't go."], ['駅に着い【たら】、電話してください。', 'Please call me when you get to the station.']], re: '[ただ]ら[、,]' },
  { id: 'ba', lv: 'N4', t: '～ば', m: 'if', e: 'Change u to e + ば (行く → 行けば); い-adjectives: い → ければ. Often for general rules and advice.', x: [['安けれ【ば】、買います。', "If it's cheap, I'll buy it."], ['どうすれ【ば】いいですか。', 'What should I do?']], re: '[えけげせてねべめれ]ば' },
  { id: 'to-cond', lv: 'N4', t: 'Dictionary form + と', m: 'whenever / if (always)', e: 'When the first thing happens, the second always follows: machines, nature, directions.', x: [['このボタンを押す【と】、ドアが開きます。', 'When you press this button, the door opens.']], re: 'る[と]、|うと、|くと、|すと、' },
  { id: 'nara', lv: 'N4', t: '～なら', m: 'if it is (about) ...', e: 'Picks up a topic the other person raised, and adds advice or a comment.', x: [['すし【なら】、あの店がいいですよ。', 'If it\'s sushi you want, that shop is good.']], re: 'なら' },
  { id: 'temo', lv: 'N4', t: '～ても', m: 'even if', e: 'て-form + も: the result does not change.', x: [['雨が降っ【ても】、行きます。', "Even if it rains, I'll go."], ['いくら食べ【ても】、太らない。', "However much I eat, I don't put on weight."]], re: '[てで]も[、,]' },
  { id: 'nakereba', lv: 'N4', t: '～なければならない', m: 'must / have to', e: 'ない-form without い + ければならない. In speech: なきゃ, なくちゃ.', x: [['毎日薬を飲ま【なければなりません】。', 'I have to take medicine every day.']], re: 'なければな[らりる]|なきゃ|なくちゃ|ないといけ' },
  { id: 'nakutemo-ii', lv: 'N4', t: '～なくてもいい', m: "don't have to", e: 'ない-form without い + くてもいい: something isn\'t necessary.', x: [['あしたは来【なくてもいい】です。', "You don't have to come tomorrow."]], re: 'なくてもいい' },
  { id: 'sou-looks', lv: 'N4', t: 'Stem + そう', m: 'looks like / seems about to', e: 'From how something looks: おいしそう (looks tasty), 雨が降りそう (looks like rain). いい → よさそう.', x: [['このケーキはおいし【そう】ですね。', 'This cake looks delicious.'], ['雨が降り【そう】です。', 'It looks like it will rain.']], re: '[^だ]そう[だでな]' },
  { id: 'sou-hear', lv: 'N4', t: 'Plain form + そうだ', m: 'I hear that', e: 'Passes on something you heard or read.', x: [['あしたは雪が降る【そうです】。', "I hear it will snow tomorrow."]], re: '[るただいい]そうです' },
  { id: 'you-da', lv: 'N4', t: '～ようだ / みたい', m: 'it seems / like', e: 'A guess from what you see or know. みたい is the casual version. ～のように: like (a comparison).', x: [['だれもいない【ようです】。', 'It seems nobody is here.'], ['夢の【ような】話', 'a story like a dream']], re: 'ようだ|ようです|ような|ように|みたい' },
  { id: 'rashii', lv: 'N4', t: '～らしい', m: 'apparently / typical of', e: 'Something you heard; or (after a noun) typical of it: 男らしい.', x: [['あの店は閉まった【らしい】。', 'Apparently that shop has closed.']], re: 'らしい' },
  { id: 'kamoshirenai', lv: 'N4', t: '～かもしれない', m: 'might / maybe', e: 'Something possible but not certain.', x: [['午後は雨が降る【かもしれません】。', 'It might rain this afternoon.']], re: 'かもしれ' },
  { id: 'hazu', lv: 'N4', t: '～はず', m: 'should be / expected', e: 'What you expect from what you know.', x: [['彼はもう着いた【はず】です。', 'He should have arrived by now.']], re: 'はず' },
  { id: 'passive', lv: 'N4', t: 'Passive (～られる / ～れる)', m: 'is done (by)', e: 'Ichidan: る → られる. Godan: u → a + れる (読む → 読まれる). The doer takes に. Often used when something bad happens to you.', x: [['先生にほめ【られました】。', 'I was praised by the teacher.'], ['電車で足を踏ま【れた】。', 'Someone stepped on my foot on the train.']], re: '[かがさたなばまらわ]れ[るたま]|られ[るたま]' },
  { id: 'causative', lv: 'N4', t: 'Causative (～させる / ～せる)', m: 'make / let someone do', e: 'Ichidan: る → させる. Godan: u → a + せる. ～させてください: please let me.', x: [['母は弟に野菜を食べ【させた】。', 'My mother made my brother eat vegetables.'], ['わたしに払わ【せて】ください。', 'Please let me pay.']], re: 'させ|[かがさたなばまらわ]せ[るたてま]' },
  { id: 'te-shimau', lv: 'N4', t: '～てしまう', m: 'end up doing / do completely', e: 'Something finished, often with regret. In speech: ちゃう / じゃう.', x: [['財布を忘れ【てしまいました】。', 'I (accidentally) forgot my wallet.'], ['ケーキを全部食べ【ちゃった】。', 'I ate the whole cake.']], re: '[てで]しま|ちゃ[うっ]|じゃ[うっ]' },
  { id: 'te-oku', lv: 'N4', t: '～ておく', m: 'do in advance', e: 'Doing something now to be ready for later, or leaving something as it is.', x: [['旅行の前にホテルを予約し【ておきます】。', "I'll book the hotel before the trip."]], re: '[てで]お[くきか]|とく|といて' },
  { id: 'te-miru', lv: 'N4', t: '～てみる', m: 'try doing', e: 'Do something to see what it is like.', x: [['このくつをはい【てみても】いいですか。', 'May I try these shoes on?'], ['日本の料理を作っ【てみた】。', 'I tried making Japanese food.']], re: '[てで]み[るたて]|[てで]みま' },
  { id: 'te-aru', lv: 'N4', t: '～てある', m: 'has been done (and stays so)', e: 'The state left by someone\'s action, with a verb that takes を: 窓が開けてある.', x: [['黒板に名前が書い【てあります】。', 'A name is written on the blackboard.']], re: '[てで]あ[るり]' },
  { id: 'giving', lv: 'N4', t: 'あげる / くれる / もらう', m: 'give / give (to me) / receive', e: 'あげる: I or others give to someone else. くれる: someone gives to me or my group. もらう: receive. After a て-form, about doing a favour.', x: [['友達に本を【あげました】。', 'I gave my friend a book.'], ['母がセーターを【くれました】。', 'My mother gave me a sweater.'], ['先生に教えて【もらいました】。', 'The teacher taught me (as a favour).']], re: 'あげ[るまた]|くれ[るまた]|もら[うい]' },
  { id: 'nagara', lv: 'N4', t: 'Stem + ながら', m: 'while', e: 'Doing two things at once; the main action comes last.', x: [['音楽を聞き【ながら】勉強します。', 'I study while listening to music.']], re: 'ながら' },
  { id: 'tame', lv: 'N4', t: '～ために', m: 'in order to / because of', e: 'Dictionary form or noun + の + ために: the purpose of an action.', x: [['日本で働く【ために】、日本語を勉強しています。', "I'm studying Japanese in order to work in Japan."]], re: 'ために|ため[、,]' },
  { id: 'you-ni', lv: 'N4', t: '～ように', m: 'so that', e: 'A goal you can\'t control directly (with potential or negative verbs). ～ようになる: come to (be able to); ～ようにする: make a point of.', x: [['よく見える【ように】、前に座ります。', 'I sit at the front so I can see well.'], ['漢字が読める【ようになりました】。', "I've become able to read kanji."]], re: 'ように' },
  { id: 'sugiru', lv: 'N4', t: '～すぎる', m: 'too much', e: 'Verb stem or adjective stem + すぎる: 食べすぎる (eat too much), 高すぎる (too expensive).', x: [['きのうは飲み【すぎました】。', 'I drank too much yesterday.'], ['この問題は難し【すぎる】。', 'This question is too hard.']], re: 'すぎ' },
  { id: 'yasui', lv: 'N4', t: 'Stem + やすい / にくい', m: 'easy to / hard to', e: 'Added to a verb stem: 読みやすい (easy to read), わかりにくい (hard to understand).', x: [['このペンは書き【やすい】です。', 'This pen is easy to write with.'], ['この字は読み【にくい】。', 'This writing is hard to read.']], re: '[いきぎしちにびみり]やす[いく]|[いきぎしちにびみり]にく[いく]' },
  { id: 'hou-yori', lv: 'N4', t: 'AよりBのほうが', m: 'B is more ... than A', e: 'Compares two things. 一番: the most.', x: [['バス【より】電車【のほうが】速いです。', 'The train is faster than the bus.'], ['くだものの中でりんごが【一番】好きです。', 'Of all fruit, I like apples best.']], re: 'より|のほうが|一番' },
  { id: 'shi', lv: 'N4', t: '～し', m: 'and also (giving reasons)', e: 'Lists reasons, with the sense "and what\'s more".', x: [['この店は安い【し】、おいしい【し】、よく来ます。', 'This place is cheap and tasty, so I come often.']], re: '[いだ]し[、,]' },
  { id: 'node', lv: 'N4', t: '～ので', m: 'because / since', e: 'Like から, but softer and more polite; good for explaining. After nouns and な-adjectives: なので.', x: [['熱がある【ので】、休みます。', "I have a fever, so I'll take the day off."]], re: 'ので' },
  { id: 'noni', lv: 'N4', t: '～のに', m: 'even though', e: 'The result is not what you expected; often with surprise or disappointment.', x: [['たくさん勉強した【のに】、試験に落ちた。', 'Even though I studied a lot, I failed the exam.']], re: 'のに' },
  { id: 'kedo', lv: 'N4', t: '～けど / けれども', m: 'but / although', e: 'The everyday "but". Also softens a request: すみませんけど...', x: [['高い【けど】、買います。', "It's expensive, but I'll buy it."]], re: 'けど|けれど' },
  { id: 'n-desu', lv: 'N4', t: '～んです / のです', m: "it's that ... (explaining)", e: 'Gives or asks for an explanation; in questions it shows interest. どうしたんですか: what happened?', x: [['頭が痛い【んです】。', "(It's that) I have a headache."], ['どこへ行く【んですか】。', 'Where are you off to?']], re: 'んです|のです|んだ' },
  { id: 'nominal', lv: 'N4', t: '～の / ～こと', m: 'doing (turning a verb into a noun)', e: 'Plain form + の or こと makes "the act of doing": 泳ぐのが好き (I like swimming).', x: [['わたしは本を読む【の】が好きです。', 'I like reading books.'], ['趣味は写真をとる【こと】です。', 'My hobby is taking photos.']], re: '[るう]のが|[るう]ことが|[るう]ことです' },
  { id: 'naru', lv: 'N4', t: '～くなる / ～になる', m: 'become', e: 'い-adjectives: い → くなる. Nouns and な-adjectives + になる.', x: [['寒【くなりました】ね。', "It's got cold, hasn't it."], ['医者【になりたい】です。', 'I want to become a doctor.']], re: 'くな[るりっ]|にな[るりっ]' },
  { id: 'suru-ni', lv: 'N4', t: '～にする', m: 'decide on / make it', e: 'Choosing something: コーヒーにします (I\'ll have coffee). ～ことにする: decide to do.', x: [['わたしはカレー【にします】。', "I'll have the curry."], ['毎朝走る【ことにしました】。', "I've decided to run every morning."]], re: 'にします|ことにし' },
  { id: 'aida', lv: 'N4', t: '～間 / ～間に', m: 'while / during', e: '間: the whole time something lasts. 間に: at some point during it.', x: [['夏休みの【間】、国に帰ります。', "During the summer holidays I'll go home."], ['寝ている【間に】、雪が降りました。', 'It snowed while I was asleep.']], re: '間に|あいだ' },
  { id: 'toki', lv: 'N4', t: '～時', m: 'when', e: 'Plain form + 時 (noun + の時). Dictionary form: before the action; た-form: after it.', x: [['子どもの【時】、よく泳ぎました。', 'When I was a child, I often went swimming.'], ['日本へ行った【時】、富士山を見ました。', 'When I went to Japan, I saw Mt Fuji.']], re: '時[、,に]' },
];
export const grammarBy = new Map(GRAMMAR.map(g => [g.id, g]));
/** The levels kept in data files (only these are fetched, so there are no failed requests for levels not written yet). */
export const GRAMMAR_FILES = ['N5', 'N4', 'N3', 'N2', 'N1'];
const files = {};
/** Add lessons to GRAMMAR and grammarBy (ids already there are skipped). */
export const addGrammar = list => { for (const g of list) if (!grammarBy.has(g.id)) { GRAMMAR.push(g); grammarBy.set(g.id, g); } };
/** Load the lessons kept in data files into GRAMMAR and grammarBy (once; safe to call often). */
export const loadGrammar = () => Promise.all(GRAMMAR_FILES.map(lv => files[lv] ??= fetch(new URL(`../data/grammar/${lv}.json`, import.meta.url))
  .then(r => { if (!r.ok) throw new Error(`Could not load the ${lv} grammar (${r.status})`); return r.json(); })
  .then(addGrammar)
  .catch(e => { delete files[lv]; throw e; }))).then(() => GRAMMAR);
/** The sentence with the 【】 part hidden, and the hidden text. */
// Examples from the data files carry furigana as ｜漢字《かんじ》.
const RUBY = /｜([^｜《》]+)《([^《》]+)》/g;
const bare = ja => ja.replace(RUBY, '$1');
/** Text with furigana as HTML (esc: an escaping function). */
export const withRuby = (ja, esc) => esc(ja).replace(RUBY, '<ruby>$1<rt>$2</rt></ruby>');
export const blankOf = ja => ({ q: ja.replace(/【([^】]*)】/g, '＿＿'), a: [...bare(ja).matchAll(/【([^】]*)】/g)].map(m => m[1]) });
/** The sentence as plain text, and as HTML with the grammar in bold (esc: an escaping function). */
export const plain = ja => bare(ja).replace(/[【】]/g, '');
export const marked = (ja, esc) => withRuby(ja, esc).replace(/【([^】]*)】/g, '<b>$1</b>');
/** Grammar points found in a text: [{ g, n }], most frequent first. */
export function findGrammar(text) {
  const out = [];
  for (const g of GRAMMAR) {
    if (!g.re) continue;
    const n = (text.match(new RegExp(g.re, 'gm')) || []).length;
    if (n) out.push({ g, n });
  }
  return out.sort((a, b) => b.n - a.n);
}
