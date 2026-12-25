const phrase = (id, ja, en, patterns) => ({ id, kind: 'phrase', ja, en, patterns });
const talk = (id, questionEn, questionJa, starters, patterns,
 models) => ({ id, kind: 'talk', questionEn, questionJa, starters,
  patterns, models });
const unit = (id, titleJa, titleEn, goalJa, tipJa, frames, phrases,
 talks) => ({ id, titleJa, titleEn, goalJa, tipJa, frames, cards: [...phrases,
  ...talks] });

export const UNITS_TWO = [
  unit('reason', '理由を伝える', 'Give a reason', '意見や行動の理由を、because などで短く説明します。', 'because の後ろには理由を文で続け、because of の後ろには名詞を置きます。', [
    { en: 'I like it because ___.', ja: '___だから好き。' },
    { en: 'We were late because of ___.', ja: '___のせいで遅れた。' }
  ], [
    phrase('reason-p1', '雨が降ってるからバスに乗る。', `I take the bus because it\'s raining.`, ['* because *']),
    phrase('reason-p2', '渋滞のせいで到着が遅れた。', 'We got there late because of traffic.', ['* because of *']),
    phrase('reason-p3', '時間があるから歩こう。', 'We have time, so let\'s walk.', ['* so *']),
    phrase('reason-p4', '電車が遅れてたからタクシーにした。', 'The train was late, so I took a cab.', ['* so *']),
    phrase('reason-p5', '仕事が立て込んでるから家で食べる。', 'I\'m eating at home because work is busy.', ['* because *']),
    phrase('reason-p6', '強風のせいでフェリーが欠航した。', 'The ferry stopped running because of high winds.', ['* because of *']),
    phrase('reason-p7', '早く着いたからコーヒーを買った。', 'I got there early, so I grabbed a coffee.', ['* so *']),
    phrase('reason-p8', 'カフェが閉まってたから近くで昼食を買った。', 'The cafe was closed, so I got lunch nearby.', ['* so *'])
  ], [
    talk('reason-t1', 'Why do you like your usual way to work?',
 'いつもの通勤方法が好きなのはどうしてですか？', ['I stick with it because ...', 'My commute works for me since ...',
 'I started taking ___ because ...'], ['* because *', '* because of *',
 'since *', '* when *', '* so *'], [`I take the train because it\'s reliable. I can count on it even when traffic is bad.`,
 'I walk to work when the weather is nice. It clears my head before the day starts.']),
    talk('reason-t2', 'Why do people bring lunch to work?', '職場に昼食を持ってくる人がいるのはどうしてですか？',
 ['A lot of people bring lunch because ...', 'People pack food when ...',
 'For me, lunch from home ...'], ['* because *', '* because of *',
 '* so *'], ['People bring lunch because it costs less. They can also eat what they like.',
 `Some people pack lunch because of food allergies. It\'s easier to know what\'s in it.`]),
    talk('reason-t3', 'What do you do when your plans change?',
 '予定が変わったらどうしますか？', ['If a plan changes, I ...', 'Last time that happened, ...',
 'I usually check ___ because ...'], ['* so *', '* because *',
 'if *', 'when *'], ['I check the bus times, so I know how to get there. Then I message everyone.',
      'I call my friend because we need to pick a new time. We usually find another day.'])
  ]),
  unit('feeling', '気持ちを話す', 'Share a feeling', '今や過去の気持ちを、自然なひと言で表します。', 'I feel like の後ろは doing の形にすると、「〜したい気分」が言えます。', [
    { en: 'I feel like ___ today.', ja: '今日は___したい気分。' },
    { en: 'I felt ___ after ___.', ja: '___のあと___な気持ちだった。' }
  ], [
    phrase('feeling-p1', '今日は早く帰りたい気分。', 'I feel like going home early today.', ['i feel like *']),
    phrase('feeling-p2', '外を散歩したい気分。', 'I feel like taking a walk outside.', ['i feel like *']),
    phrase('feeling-p3', '新しい部屋は明るくて静かに感じる。', 'The new room feels bright and quiet.', ['* feels *']),
    phrase('feeling-p4', 'あのスープは温かくてほっとする味がする。', 'That soup tastes warm and comforting.', ['* tastes *']),
    phrase('feeling-p5', '昨日の会議のあとほっとした。', 'I felt relieved after yesterday’s meeting.', ['i felt *']),
    phrase('feeling-p6', '発言したとき緊張した。', 'I felt nervous when I spoke up.', ['i felt *']),
    phrase('feeling-p7', '何か足りない気がする。', "I feel like something\'s missing.", ['i feel like *']),
    phrase('feeling-p8', '新しい机は使い心地がいい。', 'The new desk feels comfortable to use.', ['* feels *'])
  ], [
    talk('feeling-t1', 'How did you feel after finishing a hard task?',
 '大変な作業を終えたあと、どんな気持ちでしたか？', ['When I finally finished, ...', 'I felt ___ because ...',
 'The best part was ...'], ['i felt *', '* feels *', '* felt *'],
 ['I felt proud after the team finished. We had been working on it all week.',
 'I felt relieved when I sent the report. I had checked every number twice.']),
    talk('feeling-t2', 'What do you feel like doing on a free evening?',
 '予定のない夜は何をしたい気分になりますか？', ['On a quiet evening, I feel like ...',
 'If I have the night free, ...', 'I usually want to ...'], ['i feel like *',
 '* feels *'], ['I feel like cooking something simple. Then I can take my time and listen to music.',
 `I feel like calling a friend after dinner. We haven\'t caught up in a while.`]),
    talk('feeling-t3', 'How did you feel on your first day somewhere new?',
 '新しい場所での初日はどんな気持ちでしたか？', ['My first day felt ...', 'I was a little ___ until ...',
 'I remember feeling ___ when ...'], ['i felt *', '* felt *',
 '* feels *'], ['I felt nervous, but everyone was kind. By lunch, I was starting to relax.',
      'The office felt busy on my first day. I was glad someone showed me around.'])
  ]),
  unit('story', '出来事を話す', 'Tell a short story', '過去の出来事と、そのときの反応を一緒に伝えます。', '出来事を過去形で話してから I was like と続けると、そのときの反応が伝わります。', [
    { en: 'I ___ and I was like, “___!”', ja: '___して、「___！」ってなった。' },
    { en: 'My ___ said ___, and I was like, “___!”', ja: '___に___と言われて、「___！」ってなった。' }
  ], [
    phrase('story-p1', 'バスに乗り遅れて、「しまった！」ってなった。', 'I missed the bus. I was like, “Oh no!”', ['i was like *']),
    phrase('story-p2', '鍵を見つけて、「あった！」ってなった。', 'I found my keys. I was like, “There they are!”', ['i was like *']),
    phrase('story-p3', '会議が早く終わって、「もう？」ってなった。', 'The meeting ended early. I was like, “Already?”', ['i was like *']),
    phrase('story-p4', '友達が来て、「来てくれたんだ！」ってなった。', 'My friend showed up. I was like, “You made it!”', ['i was like *']),
    phrase('story-p5', 'コーヒーをこぼして、「あー、やっちゃった！」ってなった。', 'I spilled my coffee. I was like, “Oh, come on!”', ['i was like *']),
    phrase('story-p6', '電車に間に合って、「よかった！」ってほっとした。', 'I caught the train. I was like, “What a relief!”', ['i was like *']),
    phrase('story-p7', '道を間違えて、「え、こっちじゃない？」ってなった。', 'I took the wrong street. I was like, “Wait, what?”', ['i was like *']),
    phrase('story-p8', '上司にリーダーにされて、「え、私？」ってなった。', 'My boss made me the leader. I was like, “Wait, me?”', ['i was like *'])
  ], [
    talk('story-t1', 'Tell us about a small surprise from your week.',
 '今週あったちょっとした驚きを話してください。', ['I opened ___ and I was like, “___!”',
 'Someone told me ___, and I was like, “___!”', 'I walked in and saw ___, so I was like, “___!”'],
      ['i was like *', 'we were like *'], [
        `I opened the office door and I was like, “Wait, you\'re all here?” My team had planned a surprise lunch.`,
        'My boss told me the meeting was canceled. I was like, “Oh, nice!” I finally had time to finish my notes.'
      ]),
    talk('story-t2', 'Tell us about a small problem on your way somewhere.',
 'どこかへ行く途中で起きた小さな困りごとを話してください。', ['I was on my way to ___ when ...',
 'I looked up and I was like, “___!”', 'I missed ___, so I was like, “___!”'],
      ['i was like *', 'we were like *'], [
        'I missed my stop on the way to work. I was like, “Not again!” I got off at the next one and walked back.',
        'It started raining while I was walking. I was like, “Seriously?” Luckily, there was a shop nearby.'
      ]),
    talk('story-t3', 'Tell us about a moment that made you happy.',
 'うれしくなった瞬間について話してください。', ['When ___ happened, I was like, “___!”',
 'My ___ said ___, and I was like, “___!”', 'I saw ___ and thought, “___!”'],
 ['i was like *', 'we were like *'], ['The team finished the project early. I was like, “We did it!” We went out for lunch to celebrate.',
      'I got a kind note from a coworker. I was like, “Aw, that made my day.” It was a nice surprise.'])
  ]),
  unit('condition', '条件を伝える', 'Talk about conditions', '条件によって変わることや、自分の選び方を伝えます。', 'If の節を先に置くと条件が目立ち、後ろに置くとまず自分の行動を伝えられます。', [
    { en: 'If I\'m ___, I ___.', ja: '___なら、___する。' },
    { en: 'It depends on ___.', ja: '___によるかな。' }
  ], [
    phrase('condition-p1', '雨なら中で会おう。', 'If it rains, let\'s meet inside.', ['if *']),
    phrase('condition-p2', '時間があればチームと昼食を食べる。', 'If I have time, I eat lunch with my team.', ['if *']),
    phrase('condition-p3', '天気によるかな。', 'It depends on the weather.', ['it depends on *']),
    phrase('condition-p4', '昼食は会議がいつ終わるか次第。', 'Lunch depends on when the meeting ends.', ['* depends on *']),
    phrase('condition-p5', '着いたらメッセージしてね。', 'When you get there, send me a message.', ['when *']),
    phrase('condition-p6', '寒いときは温かいお茶をいれる。', `When it\'s cold, I make hot tea.`, ['when *']),
    phrase('condition-p7', '席が空いてたら窓側に座る。', 'If a seat is open, I sit by the window.', ['if *']),
    phrase('condition-p8', '何時に帰れるかは仕事次第。', 'When I get home depends on work.', ['* depends on *'])
  ], [
    talk('condition-t1', 'What do you do when weather changes your plans?',
 '天気で予定が変わったらどうしますか？', ['If it starts raining, I ...', 'When the weather turns bad, ...',
 'My backup plan is ...'], ['if *', 'when *', '* depends on *'],
 ['If it rains, I take the train. It\'s easier than waiting for the bus.',
 'When the weather changes, I check the bus times. If service is slow, I take a cab.']),
    talk('condition-t2', 'What does your lunch choice depend on?',
 '昼食に何を食べるかは何によりますか？', ['My lunch depends on ...', 'If I have ___, I ...',
 'It mostly comes down to ...'], ['it depends *', '* depends on *',
 'if *'], ['It depends on how much time I have. If the break is short, I grab a sandwich.',
 `My lunch choice depends on what\'s nearby. I like to get outside when I can.`]),
    talk('condition-t3', 'What do you do on a busy day?', '忙しい日はどうしていますか？',
 ['When my day gets busy, ...', 'If I get a break, ...', `It depends on what\'s due, but ...`],
 ['when *', 'if *', 'it depends *'], ['When I have a busy day, I make a short list. It helps me focus on the next thing.',
      'If I get a break, I take a quick walk. It gives me a little energy.'])
  ]),
  unit('comparison', '比べて伝える', 'Compare choices', '二つの選択肢を比べて、どちらが合うかを説明します。', '比較の文では than の後ろに相手を置き、better for の後ろに目的を置きます。', [
    { en: '___ is better for ___.', ja: '___には___のほうがいい。' },
    { en: 'This one is ___ than ___.', ja: 'こっちは___より___。' }
  ], [
    phrase('comparison-p1', 'バスは電車より遅い。', 'The bus is slower than the train.', ['* is *er than *']),
    phrase('comparison-p2', 'この道は前の道より短い。', 'This route is shorter than the previous route.', ['* is *er than *']),
    phrase('comparison-p3', 'ここは夜より朝のほうが静か。', 'Mornings are quieter than evenings here.', ['* are *er than *']),
    phrase('comparison-p4', 'ビデオ会議は電話より気楽。', 'Video calls are more relaxed than phone calls.', ['* are more * than *']),
    phrase('comparison-p5', 'この椅子は前のよりずっと座りやすい。', 'This chair is way more comfortable than my old chair.', ['* is way more * than *']),
    phrase('comparison-p6', '記録を残すならメールのほうがいい。', 'Email is better for keeping a clear record.', ['* is better for *']),
    phrase('comparison-p7', '短い旅行なら電車のほうがいい。', 'The train is better for a short trip.', ['* is better for *']),
    phrase('comparison-p8', '速さの問題じゃなくて、品質の問題。', `It\'s not about speed. It\'s about quality.`, ['it\'s not * it\'s *'])
  ], [
    talk('comparison-t1', 'Which is better for a short trip, a bus or a train?',
 '短い旅行にはバスと電車のどちらがいいですか？', ['For a short trip, ___ is ...', 'I would take ___ because ...',
 'Compared with ___, ...'], ['* is *er than *', '* is better for *',
 '* is way *er than *'], [`The train is faster than the bus. I also don\'t have to worry about traffic.`,
 'A bus is better for a trip nearby. It stops closer to where I want to go.']),
    talk('comparison-t2', 'Do you prefer a quiet or a busy place to work?',
 '静かな場所とにぎやかな場所、どちらで働くほうが好きですか？', ['I get more done when ...',
 'A ___ space works better because ...', 'For calls, ___ is ...'],
 ['* is more * than *', '* is better for *', '* works better *'],
 ['A quiet place is better for my work. I can focus on one thing at a time.',
 'A quiet room is more comfortable than a cafe for calls. There\'s less background noise.']),
    talk('comparison-t3', 'How do you choose between two similar options?',
 '似た選択肢が二つあるとき、どう選びますか？', [`I look for the one that\'s ...`, 'I usually pick ___ because ...',
 `For me, it\'s not about ___; it\'s about ...`], ['* is *er than *',
 '* is more * than *', '* because *', 'it\'s not * it\'s *', 'i prefer *'],
 [`I choose the simpler one because it\'s easier to use. I don\'t need all the extra features.`,
      `For me, it\'s not about price. It\'s about whether it will last.`])
  ]),
  unit('facts', '状況を説明する', 'Describe the situation', '場所にあるものや、必要なものを具体的に伝えます。', 'There\'s のあとには一つのもの、There are のあとには複数のものを置きます。', [
    { en: 'There\'s ___ near ___.', ja: '___の近くに___がある。' },
    { en: 'We need ___ for ___.', ja: '___には___が必要。' }
  ], [
    phrase('facts-p1', '机の上にメモが一枚ある。', 'There\'s a note on the desk.', ['there\'s *']),
    phrase('facts-p2', '廊下に小さな棚がある。', 'There\'s a small shelf in the hall.', ['there\'s *']),
    phrase('facts-p3', '選択肢はたくさんある。', 'There are a lot of options.', ['there are *']),
    phrase('facts-p4', 'このあたりには店がいくつかある。', 'There are a few shops around here.', ['there are *']),
    phrase('facts-p5', '昼食のあとなら散歩できる。', 'We can take a walk after lunch.', ['we can *']),
    phrase('facts-p6', 'この部屋で資料を印刷できる。', 'We can print the handouts in this room.', ['we can *']),
    phrase('facts-p7', 'テストする時間がもっと必要。', 'We need more time to test it.', ['we need *']),
    phrase('facts-p8', '旅行には軽い上着が必要。', 'We need a light jacket for the trip.', ['we need *'])
  ], [
    talk('facts-t1', 'What is in a place where you like to work?',
 '好きな作業場所には何がありますか？', ['There\'s ___ right by ...', 'My favorite spot has ...',
 'I like working near ___ because ...'], ['there\'s *', 'there are *',
 '* is *'], ['There\'s a quiet corner by the window. I can take calls there without bothering anyone.',
 'There are plants and a small table in my favorite spot. It feels calm in the afternoon.']),
    talk('facts-t2', 'What can you do near your home or office?',
 '家や職場の近くでは何ができますか？', ['There\'s a place where ...', 'Around my office, we can ...',
 'There are a few ___, so ...'], ['there\'s *', 'there are *',
 'we can *'], ['We can get lunch at a small cafe near my office. They make a good soup.',
 'There are shops where we can buy snacks. I stop by when I forget breakfast.']),
    talk('facts-t3', 'What do you need for a good workday?', '気持ちよく働く日には何が必要ですか？',
 ['For me, a good day needs ...', 'I need ___ so I can ...', 'We need ___ when ...'],
 ['we need *', 'we can *', '* helps me *'], ['We need clear goals and enough time. Then we can make steady progress.',
      'I need a quiet place to focus. It helps me finish the work I have to do.'])
  ]),
  unit('examples', '例を挙げる', 'Give examples', '具体的な例を挙げて、伝えたいことをわかりやすくします。', 'like の後ろに例を一つ置くと、説明を短く自然に続けられます。', [
    { en: 'I like things like ___.', ja: '___みたいなものが好き。' },
    { en: 'For example, I ___.', ja: '例えば、___する。' }
  ], [
    phrase('examples-p1', '例えば、駅まで歩いて行ける。', 'For example, we can walk to the station.', ['for example *']),
    phrase('examples-p2', '例えば、短いメモがあとで役立つ。', 'For example, a quick note can help later.', ['for example *']),
    phrase('examples-p3', 'チェックリストみたいなシンプルなものがいい。', 'I want something simple, like a checklist.', ['* like a *']),
    phrase('examples-p4', '小さなカフェみたいな場所だと落ち着く。', 'I relax in places like a small cafe.', ['* like *']),
    phrase('examples-p5', '例えば、毎朝予定を確認する。', 'For example, I check my plans each morning.', ['for example *']),
    phrase('examples-p6', '会議では紙のメモみたいなものを使う。', 'We use things like paper notes in meetings.', ['* like *']),
    phrase('examples-p7', '週末は散歩みたいな静かなことを楽しむ。', 'I enjoy quiet things like a weekend walk.', ['* like *']),
    phrase('examples-p8', '例えば、近くの店で昼食を買う。', 'For example, I grab lunch at a nearby shop.', ['for example *'])
  ], [
    talk('examples-t1', 'What is one way you relax after work?',
 '仕事のあとにリラックスする方法を一つ教えてください。', ['One thing that helps me relax is ...',
 'After work, I like things like ...', 'For example, I might ...'],
 ['for example *', '* like *', '* such as *'], ['For example, I take a walk after dinner. It helps me unwind after sitting all day.',
 'I like quiet hobbies like drawing. I can do it at my own pace.']),
    talk('examples-t2', 'What kind of food do you enjoy?', 'どんな食べ物が好きですか？',
 ['I go for food like ...', 'A meal I really enjoy is ...', 'For example, I love ...'],
 ['* like *', '* such as *', 'for example *'], ['I like warm dishes like noodle soup. They are great on a cold day.',
 'I enjoy fresh food, such as fruit and salads. It feels light at lunch.']),
    talk('examples-t3', 'What helps you stay organized?', '整理整頓に役立つものは何ですか？',
 ['I keep track of things with ...', 'One thing that helps is ...',
 'For example, I use ...'], ['for example *', '* like *', '* such as *',
 '* helps *'], ['For example, I write tasks on a note. I cross them off as I finish.',
      'I use simple tools like a calendar. It keeps my appointments in one place.'])
  ]),
  unit('conclusion', 'まとめる', 'Wrap up an idea', '理由や説明のあとに、結論や次の一歩をまとめます。', 'That’s why は、前に話した理由を受けて結論を言うときに使えます。', [
    { en: 'That\'s why I ___.', ja: 'だから私は___。' },
    { en: 'So, let\'s ___.', ja: 'だから___しよう。' }
  ], [
    phrase('conclusion-p1', '雨だから中で食べよう。', 'It\'s raining, so let\'s eat inside.', ['* so *']),
    phrase('conclusion-p2', '時間がないから要点だけ話すね。', 'We\'re short on time, so I\'ll be brief.', ['* so *']),
    phrase('conclusion-p3', 'この道は静か。だから好きなんだよね。', 'This street is quiet. That’s why I like it.', ['that\'s why *']),
    phrase('conclusion-p4', '設定が簡単。だから使ってるんだ。', 'It\'s easy to set up. That’s why I use it.', ['that\'s why *']),
    phrase('conclusion-p5', '電車は速いからよく乗る。', 'The train is fast, so I take it often.', ['* so *']),
    phrase('conclusion-p6', 'みんな疲れてたから、早めに切り上げた。', 'Everyone was tired, so we called it a day.', ['* so *']),
    phrase('conclusion-p7', 'だから、小さく始めよう。', 'So, let\'s start small.', ['so *']),
    phrase('conclusion-p8', '彼女は親切だった。だからまた会いたい。', 'She was kind. That’s why I want to see her again.', ['that\'s why *'])
  ], [
    talk('conclusion-t1', 'What small change makes your day better?',
 '一日を少しよくしてくれる工夫は何ですか？', ['I started ___, so ...', 'My day is better because ...',
      'That’s why I ...'], ['* so *', 'that\'s why *', 'so *'], [
        'I pack my bag the night before, so mornings feel easier. I’m not rushing around looking for things.',
        'My walk is peaceful. That’s why I take the long way home when I have time.'
      ]),
    talk('conclusion-t2', 'Why do you like a place you visit often?',
 'よく行く場所が好きなのはどうしてですか？', ['I keep going back because ...', 'It’s ___, so ...',
 'That’s why it feels ...'], ['* because *', '* so *', 'that\'s why *'],
 ['It’s close to my office, so I go there for lunch. The food is quick and tasty.',
 'The staff remember my order. That’s why I feel at home there.']),
    talk('conclusion-t3', 'What makes a meeting useful?', '会議を有意義にするものは何ですか？',
 ['A meeting works well when ...', 'We ___, so ...', 'That’s why I like to ...'],
 ['* so *', 'that\'s why *', '* works *'], ['We share the goal first, so everyone knows what to focus on. We finish with clear next steps.',
      'We keep the meeting short. That’s why people stay focused and take part.'])
  ]),
  unit('rescue', '言葉に困ったとき', 'Keep talking when a word is missing',
 '言いたい単語が出てこないとき、見た目や使い方で説明します。', '単語が出ないときは、There’s this thing で始めて、形や使い道を一つずつ足します。',
    [
    { en: 'There\'s this thing that ___.', ja: '___するあれがあるんだよね。' },
    { en: 'You use it to ___.', ja: '___するのに使うやつ。' }
  ], [
    phrase('rescue-p1', '画面のついた大きい箱みたいなやつ。', 'There\'s this thing on my desk.', ['there\'s *']),
    phrase('rescue-p2', '画面のついた大きい箱みたいなやつ。', 'It’s like a big box with a screen.', ['it\'s like *']),
    phrase('rescue-p3', '紙をまっすぐ切るのに使うやつ。', 'You use it to cut paper in a straight line.', ['you use it to *']),
    phrase('rescue-p4', '机の一番上の引き出しに入ってる。', 'It\'s in the top desk drawer.', ['it\'s in *']),
    phrase('rescue-p5', '台所のシンクの近くにあれがあるんだよ。', 'There\'s this thing by the kitchen sink.', ['there\'s *']),
    phrase('rescue-p6', '車輪のついた小さい台車みたいなやつ。', 'It’s like a little cart with wheels.', ['it\'s like *']),
    phrase('rescue-p7', '箱を運ぶのに使うやつ。', 'You use it to move boxes around.', ['you use it to *']),
    phrase('rescue-p8', '玄関のドアの近くにある。', 'It\'s near the front door.', ['it\'s near *'])
  ], [
    talk('rescue-t1', 'Describe something you use at work without naming it.',
 '名前を言わずに、職場で使うものを説明してください。', ['There’s this thing at work that ...',
 'I forgot the word, but you use it to ...', 'It’s like ___, and it ...'],
 ['there\'s *', 'it\'s like *', 'you use it to *', 'it\'s in *',
 'it\'s near *'], ['There’s this thing on my desk. You use it to open boxes, and it has a little blade inside.',
 'I forgot the word, but it’s like a small screen. We use it to show slides in the meeting room.']),
    talk('rescue-t2', 'Describe something useful you carry in your bag.',
 'かばんに入れて持ち歩く便利なものを説明してください。', ['There’s something in my bag that ...',
 'It’s like ___, but ...', 'You use it when ...'], ['there\'s *',
      'it\'s like *', 'you use it *', 'it\'s in *'], [
        'There’s this thing in my bag that keeps my phone charged. It’s small and has a long cord.',
        'I forgot the word, but it’s like a little notebook. I use it to write down ideas.'
      ]),
    talk('rescue-t3', 'Describe a kitchen object without naming it.',
 '名前を言わずに、台所にあるものを説明してください。', ['There’s this thing by the sink ...',
 'You use it to ...', 'It’s like ___, and you keep it ...'], ['there\'s *',
 'it\'s like *', 'you use it to *', 'it\'s near *', 'it\'s in *'],
 ['There’s this thing by the sink. You use it to clean dishes, and it has a handle.',
      'It’s like a small metal tool. You use it to open cans, and it’s in the drawer.'])
  ])
];
