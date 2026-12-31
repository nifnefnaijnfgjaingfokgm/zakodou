// Each line maps one cell of a 6 × 6 illustration sheet. First field is the target kanji
// (or "-" for a vocabulary-only card). The second is a natural word using that kanji.
const rows = `
木 木 き tree
林 林 はやし grove
森 森 もり forest
休 休む やすむ rest
本 本 ほん book
明 明るい あかるい bright
山 山 やま mountain
川 川 かわ river
日 日 ひ sun
月 月 つき moon
水 水 みず water
火 火 ひ fire
雨 雨 あめ rain
雪 雪 ゆき snow
雲 雲 くも cloud
花 花 はな flower
竹 竹 たけ bamboo
田 田 た rice_field
魚 魚 さかな fish
鳥 鳥 とり bird
犬 犬 いぬ dog
猫 猫 ねこ cat
馬 馬 うま horse
牛 牛 うし cow
駅 駅 えき station
飯 ご飯 ごはん cooked_rice
校 学校 がっこう school
家 家 いえ house
橋 橋 はし bridge
門 門 もん gate
海 海 うみ sea
船 船 ふね boat
島 島 しま island
車 車 くるま car
時 時計 とけい clock
金 金 きん gold
目 目 め eye
耳 耳 みみ ear
鼻 鼻 はな nose
口 口 くち mouth
手 手 て hand
足 足 あし foot
歯 歯 は tooth
心 心臓 しんぞう heart
骨 骨 ほね bone
頭 頭 あたま head
髪 髪 かみ hair
力 力 ちから strength
父 父 ちち father
母 母 はは mother
男 男の子 おとこのこ boy
女 女の子 おんなのこ girl
王 王 おう king
姫 姫 ひめ princess
貝 貝 かい shellfish
- 蝶 ちょう butterfly
蜂 蜂 はち bee
- 蛙 かえる frog
亀 亀 かめ turtle
蛇 蛇 へび snake
豚 豚 ぶた pig
羊 羊 ひつじ sheep
鹿 鹿 しか deer
- 鼠 ねずみ mouse
虎 虎 とら tiger
竜 竜 りゅう dragon
- りんご りんご apple
桃 桃 もも peach
梨 梨 なし pear
- ぶどう ぶどう grapes
茶 お茶 おちゃ tea
卵 卵 たまご egg
石 石 いし stone
土 土 つち soil
草 草 くさ grass
葉 葉 は leaf
根 根 ね root
桜 桜 さくら cherry_blossom
城 城 しろ castle
神 神社 じんじゃ Shinto_shrine
寺 寺 てら Buddhist_temple
店 店 みせ shop
塔 塔 とう tower
市 都市 とし city
道 道 みち road
池 池 いけ pond
滝 滝 たき waterfall
湖 湖 みずうみ lake
浜 浜 はま beach
谷 谷 たに valley
星 星 ほし star
虹 虹 にじ rainbow
雷 雷 かみなり thunder
風 風 かぜ wind
空 空 そら sky
夜 夜 よる night
赤 赤 あか red
青 青 あお blue
黄 黄色 きいろ yellow
緑 緑 みどり green
黒 黒 くろ black
白 白 しろ white
春 春 はる spring
夏 夏 なつ summer
秋 秋 あき autumn
冬 冬 ふゆ winter
朝 朝 あさ morning
夕 夕日 ゆうひ setting_sun
鉛 鉛筆 えんぴつ pencil
筆 筆 ふで writing_brush
紙 紙 かみ paper
封 封筒 ふうとう envelope
- はさみ はさみ scissors
机 机 つくえ desk
椅 椅子 いす chair
鏡 鏡 かがみ mirror
靴 靴 くつ shoes
傘 傘 かさ umbrella
帽 帽子 ぼうし hat
着 着物 きもの kimono
鍵 鍵 かぎ key
銀 銀 ぎん silver
宝 宝 たから treasure
刀 刀 かたな sword
弓 弓 ゆみ bow
羽 羽 はね feather
糸 糸 いと thread
針 針 はり needle
網 網 あみ net
鈴 鈴 すず bell
灯 灯り あかり light
瓶 瓶 びん bottle
走 走る はしる run
歩 歩く あるく walk
泳 泳ぐ およぐ swim
寝 寝る ねる sleep
飲 飲む のむ drink
食 食べる たべる eat
新 新聞 しんぶん newspaper
電 電話 でんわ telephone
窓 窓 まど window
戸 戸 と door
皿 皿 さら plate
塩 塩 しお salt
- ラーメン らーめん ramen
- すし すし sushi
- おにぎり おにぎり rice_ball
- 天ぷら てんぷら tempura
- カレーライス かれーらいす curry_rice
- みそ汁 みそしる miso_soup
- なす なす eggplant
- にんじん にんじん carrot
- トマト とまと tomato
- きゅうり きゅうり cucumber
- 大根 だいこん daikon
- 玉ねぎ たまねぎ onion
- いちご いちご strawberry
- バナナ ばなな banana
- みかん みかん mandarin
- パイナップル ぱいなっぷる pineapple
- レモン れもん lemon
- メロン めろん melon
- コーヒー こーひー coffee
- 牛乳 ぎゅうにゅう milk
- 水のボトル みずのぼとる water_bottle
- オレンジジュース おれんじじゅーす orange_juice
- パン ぱん bread
- ケーキ けーき cake
- バス ばす bus
- 飛行機 ひこうき airplane
- 自転車 じてんしゃ bicycle
- タクシー たくしー taxi
- 新幹線 しんかんせん bullet_train
- ヘリコプター へりこぷたー helicopter
- カメラ かめら camera
- パソコン ぱそこん computer
- リュック りゅっく backpack
- 腕時計 うでどけい wristwatch
- 眼鏡 めがね glasses
- スマホ すまほ smartphone
- ポスト ぽすと mailbox
- 自動販売機 じどうはんばいき vending_machine
- バス停 ばすてい bus_stop
- 信号 しんごう traffic_light
- エスカレーター えすかれーたー escalator
- 階段 かいだん stairs
- 病院 びょういん hospital
- 警察官 けいさつかん police_officer
- 料理人 りょうりにん cook
- 医者 いしゃ doctor
- 先生 せんせい teacher
- 学生 がくせい student
- 箸 はし chopsticks
- フォーク ふぉーく fork
- スプーン すぷーん spoon
- 包丁 ほうちょう kitchen_knife
- 急須 きゅうす teapot
- フライパン ふらいぱん frying_pan
- サッカーボール さっかーぼーる soccer_ball
- グローブ ぐろーぶ baseball_glove
- ラケット らけっと racket
- バイオリン ばいおりん violin
- ピアノ ぴあの piano
- ギター ぎたー guitar
- タオル たおる towel
- お風呂 おふろ bath
- 歯ブラシ はぶらし toothbrush
- ソファ そふぁ sofa
- 靴下 くつした socks
- ジーンズ じーんず jeans
- パンダ ぱんだ panda
- 象 ぞう elephant
- うさぎ うさぎ rabbit
- キリン きりん giraffe
- 猿 さる monkey
- 熊 くま bear
`.trim().split('\n');
export const topics = ['Trees & light','Earth & sky','Weather & plants','Animals','Around town','At sea','Face & hands','The body','People','Small creatures','Wildlife','Fruit & tea','In the garden','Buildings','Outdoors','In the sky','Colors','Seasons','School supplies','Getting ready','Valuables','Tools','Everyday actions','At home','At a restaurant','Vegetables','Fruit','At the café','Getting around','Personal items','City streets','People at work','In the kitchen','Hobbies','In the house','At the zoo'];
export const pictures = rows.map((row,id)=>{
  const [c,w,r,en] = row.split(' ').map(x=>x.replaceAll('_',' '));
  return {id,c:c==='-'?'':c,w,r,en,topic:topics[Math.floor(id/6)]};
});
export const illustrated = new Map(pictures.filter(p=>p.c).map(p=>[p.c,p]));


// Memory devices, deliberately separate from dictionary definitions and historical etymology.
export const cues = {
 木:'Follow the trunk down the middle. Two branches stretch to the sides.',林:'Two trees stand side by side in a small grove.',森:'One tree above a pair makes a whole forest.',休:'A person 亻 leans against a tree 木 for a rest.',
 本:'Mark the base of 木 with a short line. Remember a book that takes you back to the roots of a story.',明:'Put the sun 日 and moon 月 together. Imagine how bright the sky would be.',
 山:'Trace the skyline. Three peaks rise from a single ridge.',川:'Follow three currents down a river.',日:'Picture the sun cut by the horizon.',月:'Two bands of cloud cross a crescent moon.',
 水:'A stream flows down the middle and splashes out on both sides.',火:'See two sparks jumping from the main flame.',雨:'Four drops fall under the roof of the sky.',雪:'Rain 雨 settles in layers as snow.',雲:'Think of a cloud carrying rain 雨 on its back.',花:'Look for two tiny sprouts 艹 above the flower.',竹:'Spot the two slender stalks with leaves on top.',田:'Follow the paths between four rice plots.',
 魚:'Look for the four little splashes 灬 below a fish.',鳥:'The four marks at the bottom fan out like tail feathers.',犬:'A big 大 dog has a tiny spot on its ear.',猫:'A cat with an animal side 犭 prowls through a field 田.',馬:'Four strokes at the bottom gallop like hooves.',牛:'Imagine two horns above a broad head.',
 駅:'Picture a horse 馬 waiting at an old station.',飯:'Spot the food component 飠 on the left of your rice bowl.',校:'Children meet 交 under a tree 木 at school.',家:'Look for the roof 宀 that shelters a household.',橋:'Look for 木 at the beginning of a wooden bridge.',門:'Two panels swing apart to open a gate.',海:'Three drops 氵 mark the edge of the sea.',船:'Spot the boat 舟 on the left.',島:'A mountain 山 rises from the ocean beneath a bird.',車:'A wheel and an axle seen from above.',時:'The sun 日 tells time at the temple 寺.',金:'Imagine two nuggets under a pointed roof.',
 口:'Draw a mouth opened wide. The same shape can mark an opening, as in 出口.',出:'One sprout pushes up out of another. Look for it on the exit sign.',入:'Two strokes meet as you enter a narrow passage.',目:'Turn an eye upright. Two lines frame the pupil.',耳:'The long outside stroke curls down like an ear.',手:'Hold your palm up and spread your fingers.',大:'Stand with arms and legs spread wide to look big.',小:'Squeeze the two little marks toward the middle.',人:'Two legs carry a person forward.',上:'The short stroke sits above the baseline.',下:'The small mark hangs below the top line.',中:'One line runs right through the middle of a box.',見:'An eye 目 on legs stops to look.',聞:'An ear 耳 listens between two gate panels 門.',間:'Sunlight 日 shines through a gap in a gate 門.',泳:'Three drops 氵 trail a swimmer.',紙:'Imagine threads 糸 pressed flat into paper.',茶:'Leaves 艹 are picked above the wooden tree 木.',傘:'People shelter under a single umbrella.',糸:'Trace the loop and the loose ends of a thread.',男:'Imagine someone using strength 力 to work in a field 田.'
};
export const builds = {
 林:['木木','left and right'],森:['木木木','top, lower left, lower right'],休:['亻木','left and right'],明:['日月','left and right'],本:['木一','tree, then a short mark at its base'],時:['日寺','left and right'],聞:['門耳','outside and inside'],間:['門日','outside and inside'],見:['目儿','top and bottom'],男:['田力','top and bottom'],校:['木交','left and right'],泳:['氵永','left and right'],紙:['糸氏','left and right'],海:['氵毎','left and right'],語:['言吾','left and right'],好:['女子','left and right'],体:['亻本','left and right'],岩:['山石','top and bottom'],音:['立日','top and bottom'],町:['田丁','left and right'],畑:['火田','left and right'],炎:['火火','top and bottom'],妹:['女未','left and right'],村:['木寸','left and right'],古:['十口','top and bottom'],名:['夕口','top and bottom'],字:['宀子','top and bottom'],困:['囗木','outside and inside'],問:['門口','outside and inside'],思:['田心','top and bottom'],意:['音心','top and bottom'],品:['口口口','top, lower left, lower right'],日:['口一','frame and inside line'],早:['日十','top and bottom']
};
