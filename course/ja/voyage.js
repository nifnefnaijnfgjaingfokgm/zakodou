// Two field lessons per stop. Each runs in three rounds: find a sign, interpret speech, respond.
// Keys are stable across releases. Answers are shuffled only for display.
export const ports=[
 ['Spring','Hiragana','あ',9,34,'kana','Learn the kana','あいうえお'],
 ['Red bridge','Katakana','ア',23,68,'kana','Practice loanwords','アイウエオ'],
 ['Rice fields','N5','木',32,40,'read/n5-3','At a restaurant','木林森休本明'],
 ['Castle town','N4','城',51,34,'read/n4-1','A convenience store job','城門店買食飲'],
 ['Local line','N3','駅',66,57,'read/n3-2','The forgotten umbrella','駅電車出口傘'],
 ['Harbor','N2','港',77,38,'read/n2-2','A business email','港船客欠航変'],
 ['Lighthouse','N1','灯',89,48,'read/n1-3','A rural rail line','灯塔沿岸路線'],
 ['Open sea','Beyond','海',95,77,'read/new','Bring your own text','海洋波漁資源']
];
export const lessons=`
hello|Greet your host|106|あさ|asa · morning|よる|ひる|おはようございます。|Good morning|Good evening|Good night|Greet the innkeeper in the morning.|おはようございます。|おやすみなさい。|さようなら。|あ is the first sound in あさ. Use おはようございます for a polite morning greeting.
water|Ask for water|10|みず|mizu · water|そら|やま|おみずですか。|Water?|Tea?|Milk?|Confirm that you want water.|はい、みずをください。|いいえ、おちゃです。|みずはありません。|The polite お in おみず leaves the meaning intact. をください is a useful way to make a request.
cafe|Order coffee|162|コーヒー|kōhī · coffee|ケーキ|カレー|コーヒーはホットですか、アイスですか。|Hot or iced?|Tea or coffee?|One or two?|Order iced coffee.|アイスでお願いします。|ホットでお願いします。|お茶をください。|The long bars in コーヒー stretch the vowel before them. アイス here means iced.
bus|Catch the bus|168|バス|basu · bus|パン|ペン|バスはここに来ます。|The bus comes here.|The train is late.|The bus is full.|Ask when the bus will come.|バスはいつ来ますか。|バスはいくらですか。|バスは赤いです。|The two marks on ハ turn ha into ba. いつ asks when and いくら asks how much.
exit|Find the exit|24|出口|でぐち · exit|入口|東口|出口は右です。|The exit is on the right.|The exit is on the left.|The entrance is closed.|You missed the directions. Ask the attendant to repeat them.|もう一度お願いします。|いくらですか。|切符を二枚ください。|出 means go out and 口 means opening. In 出口 the reading of 口 changes from くち to ぐち. もう一度 means once more.
meal|Choose a meal|18|魚|さかな · fish|肉|卵|今日の魚は売り切れです。|The fish is sold out.|The fish is cheap.|The fish is cold.|Order vegetables instead.|じゃ、野菜をお願いします。|魚を二つください。|野菜は食べません。|売り切れ means sold out. じゃ signals that you are adjusting your plan.
gate|Visit the castle|78|正門|せいもん · main gate|裏門|出口|正門は五時に閉まります。|The main gate closes at five.|It opens at five.|It closes at four.|Ask if it is still possible to enter.|まだ入れますか。|もう出ましたか。|五つありますか。|閉まる describes something closing. 入れる expresses the possibility of entering.
shop|Decline a bag|81|袋|ふくろ · bag|靴|紙|袋は一枚五円です。|Each bag costs five yen.|There are five receipts.|The bags are free.|Say that you brought your own bag.|袋は持ってきたので、いりません。|五枚ください。|袋を買いたいです。|枚 counts thin, flat things. ので gives the reason for declining.
rail|Change trains|172|乗り換え|のりかえ · transfer|運休|終点|京都へ行く方は、次の駅でお乗り換えください。|Change at the next station.|Stay on until the end.|Board at Kyoto.|Check whether you can change to an express train.|急行に乗り換えられますか。|急行を降りました。|京都に住んでいます。|Listen for 次の駅で, which tells you where to act. 急行 is an express train.
lost|Recover an umbrella|117|忘れ物|わすれもの · lost item|買い物|飲み物|どんな傘をお探しですか。|What kind of umbrella is it?|Where did you buy it?|What time did you leave?|Describe your folding umbrella.|青い折りたたみ傘です。|明日取りに来ます。|傘を借りてもいいですか。|お探しですか politely asks what someone is looking for. Give a distinguishing detail.
sail|Handle a cancellation|31|欠航|けっこう · canceled sailing|出航|到着|強風のため、本日の最終便は欠航となりました。|The last sailing is canceled.|All sailings are on time.|The first boat left early.|Ask to move your reservation to tomorrow.|明日の便に変更できますか。|予約は必要ありません。|今日の便に間に合いました。|のため introduces the cause. The scope is 最終便, the final departure.
client|Confirm a delivery|111|納期|のうき · delivery deadline|送料|在庫|納期を一週間ほど延ばしていただけないでしょうか。|They want a week longer.|They want delivery a week early.|They want a discount.|Say you will check internally before replying.|社内で確認の上、ご連絡いたします。|今すぐ発送してください。|すでに受け取りました。|延ばす means extend. の上 indicates the check will happen first.
coast|Interpret a warning|30|立入禁止|たちいりきんし · no entry|徐行|通行可|高波のおそれがあるため、当面の間、遊歩道を閉鎖します。|The path is closed for now.|The path closes only at night.|The route has just reopened.|Ask where the detour is.|迂回路をご案内いただけますか。|波は静かでしたね。|このまま進んでも構いません。|おそれ marks a risk. 当面の間 leaves the reopening date unspecified.
policy|Read a proposal|84|存続|そんぞく · continued existence|廃止|統合|赤字だからといって、直ちに路線を廃止すべきだとは限りません。|A deficit alone need not justify immediate closure.|The line must close now.|The line is profitable.|Support further discussion of the impacts.|住民への影響も踏まえて検討しましょう。|議論の余地は一切ありません。|赤字ではなかったのですね。|からといって challenges an inference. とは限らない means it does not necessarily follow.
fishing|Weigh competing claims|18|漁獲制限|ぎょかくせいげん · catch limits|漁港整備|航路変更|資源保護の必要性は認めるものの、一律の規制には疑問が残る。|The speaker questions uniform rules.|The speaker rejects conservation.|The speaker endorses every rule.|Propose a region-specific alternative.|地域の実情に即した対策を講じてはどうでしょう。|全国で同じ基準を適用すべきです。|保護する必要はないでしょう。|ものの concedes the first claim while reserving judgment about the second.
ocean|Report a finding|30|調査結果|ちょうさけっか · survey results|調査依頼|調査費用|この結果だけで因果関係を断定するのは早計だ。|A causal conclusion is premature.|Causality has been established.|The survey was canceled.|Acknowledge the uncertainty and propose a next step.|追加調査を行った上で改めて判断しましょう。|原因は既に特定されています。|調査を続ける意味はありません。|早計 means hasty judgment. 上で puts a second decision after more evidence.
`.trim().split('\n').map((line,i)=>{
 const [key,title,pic,sign,meaning,b,c,audio,interpret,d,e,task,reply,f,g,why]=line.split('|');
 return {key,title,pic:+pic,port:Math.floor(i/2),sign,meaning,audio,why,steps:[
 ['Find the sign or word for '+meaning.split(' · ')[1],sign,b,c],
 ['What did you hear?',interpret,d,e],[task,reply,f,g]
 ]};
});
