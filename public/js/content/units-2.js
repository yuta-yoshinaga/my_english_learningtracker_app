const advice = '先に知っている型を選び、あとから言葉を入れましょう。日本語をそのまま訳さず、短く話しましょう。';
const phrase = (id, ja, en, pattern) => ({ id, kind: 'phrase', ja, en, patterns: [pattern] });
  const talk = (id, questionEn, questionJa, patterns, models) => ({ id,
  kind: 'talk', questionEn, questionJa, starters: ['I think ...',
  'For me, ...', 'One example is ...'], patterns, models });
  const unit = (id, titleJa, titleEn, goalJa, en, ja, phrases,
  talks) => ({ id, titleJa, titleEn, goalJa, tipJa: advice,
  frames: [{ en, ja }], cards: [...phrases, ...talks] });

export const UNITS_TWO = [
  unit('reason', '理由を伝える', 'Give a reason', '意見のあとに、理由や結果を加えます。', 'I take the train because it is reliable.', '電車は時間が正確なので利用します。', [
    phrase('reason-p1','雨なのでバスに乗ります。','I take the bus because it is raining.','* because *'),
    phrase('reason-p2','渋滞のため到着が遅れました。','We arrived late because of traffic.','* because of *'),
    phrase('reason-p3','時間があるので少し歩きます。','Since we have time, let us walk.','since *'),
    phrase('reason-p4','電車が遅れていたのでタクシーにしました。','The train was late, so I took a taxi.','* so *'),
    phrase('reason-p5','仕事が忙しいので家で食べます。','I eat at home because work is busy.','* because *'),
    phrase('reason-p6','強風のため船は出ませんでした。','The boat stayed in because of the wind.','because of *'),
    phrase('reason-p7','先に着いたので席を取りました。','Since I arrived early, I saved a seat.','since *'),
    phrase('reason-p8','お店が閉まっていたので昼食を買いました。','The cafe was closed, so I bought lunch.','* so *')
  ], [
      talk('reason-t1','Why do you like your usual way to work?',
      'いつもの通勤方法が好きな理由は何ですか？',['* because *','since *'],['I take the train because it is reliable.',
      'Since the walk is short, I often walk.']),
      talk('reason-t2','Why do people bring lunch to work?',
      '昼食を職場に持ってくる人がいるのはなぜですか？',['* because *','* because of *'],
      ['People bring lunch because it costs less.','Some bring food because of a special diet.']),
      
      talk('reason-t3','What do you do when your plan changes?',
      '予定が変わったらどうしますか？',['* so *','* because *'],['I check the time, so I can plan again.',
      'I call my friend because we need a new time.'])
  ]),
  unit('feeling', '気持ちを話す', 'Share a feeling', '今や過去の気持ちをシンプルに表します。', 'I felt proud after the team finished.', 'チームでやり終えて誇らしい気持ちでした。', [
    phrase('feeling-p1','今日は早く帰りたい気分です。','I feel like going home early today.','i feel like *'),
    phrase('feeling-p2','外を歩きたい気分です。','I feel like taking a walk outside.','i feel like *'),
    phrase('feeling-p3','新しい部屋は明るく感じます。','The new room feels bright and quiet.','* feels *'),
    phrase('feeling-p4','そのスープはほっとする味です。','That soup feels warm and comforting.','* feels *'),
    phrase('feeling-p5','昨日の会議のあと安心しました。','I felt relieved after yesterday’s meeting.','i felt *'),
    phrase('feeling-p6','初めて話したとき緊張しました。','I felt nervous when I spoke first.','i felt *'),
    phrase('feeling-p7','今日は少し休みたい気分です。','I feel like having a quiet evening.','i feel like *'),
    phrase('feeling-p8','新しい机は使いやすく感じます。','The new desk feels comfortable to use.','* feels *')
  ], [
      talk('feeling-t1','How did you feel after finishing a hard task?',
      '難しい作業を終えたあと、どんな気持ちでしたか？',['i felt *','* feels *'],['I felt proud after the team finished.',
      'I felt tired, but the result felt good.']),
      talk('feeling-t2','What do you feel like doing on a free evening?',
      '自由な夜に何をしたい気分になりますか？',['i feel like *'],['I feel like cooking something simple.',
      'I feel like calling a friend after dinner.']),
      talk('feeling-t3','How did you feel on your first day at a new place?',
      '新しい場所での初日はどんな気持ちでしたか？',['i felt *','* felt *'],['I felt nervous, but everyone was kind.',
      'The office felt busy on my first day.'])
  ]),
  unit('story', '出来事を話す', 'Tell a short story', '短い過去形の文で出来事と反応を伝えます。', 'I missed the bus. I was like, “Oh no!”', 'バスに乗り遅れて、「あーあ」と思いました。', [
    phrase('story-p1','バスに乗り遅れて、しまったと思いました。','I missed the bus. I was like, “Oh no!”','i was like *'),
    phrase('story-p2','鍵を見つけて、ほっとしました。','I found my keys. I was like, “Great!”','i was like *'),
    phrase('story-p3','会議が早く終わって、驚きました。','The meeting ended early. I was like, “Really?”','i was like *'),
    phrase('story-p4','友達が来て、うれしかったです。','My friend showed up. I was like, “Nice!”','i was like *'),
    phrase('story-p5','コーヒーをこぼして、あっと思いました。','I spilled my coffee. I was like, “Oops!”','i was like *'),
    phrase('story-p6','電車に間に合って、よかったと思いました。','I caught the train. I was like, “Good!”','i was like *'),
    phrase('story-p7','道を間違えて、困ったと思いました。','I took the wrong street. I was like, “Wait!”','i was like *'),
    phrase('story-p8','昼食を見つけて、やったと思いました。','I found my lunch. I was like, “Yes!”','i was like *')
  ], [
      talk('story-t1','Tell us about a small surprise from your week.',
      '今週あったちょっとした驚きを話してください。',['i was like *'],['I opened the door. I was like, “Oh, hi!”',
      'My friend brought snacks. I was like, “Nice!”']),
      talk('story-t2','Tell us about a small problem on your way somewhere.',
      'どこかへ行く途中の小さな困りごとを話してください。',['i was like *'],['I missed my stop. I was like, “Oh no!”',
      'It started raining. I was like, “Not now!”']),
      talk('story-t3','Tell us about a moment that made you happy.',
      'うれしくなった瞬間について話してください。',['i was like *'],['The team finished early. I was like, “Great!”',
      'I got a kind note. I was like, “Aw, thanks!”'])
  ]),
  unit('condition', '条件を伝える', 'Talk about conditions', '場合によって変わることを短く説明します。', 'If it rains, we can meet inside.', '雨なら中で会えます。', [
    phrase('condition-p1','雨なら中で会いましょう。','If it rains, let us meet inside.','if *'),
    phrase('condition-p2','時間があれば一緒に昼食を食べます。','If I have time, I eat with my team.','if *'),
    phrase('condition-p3','行き方は天気によります。','It depends on the weather today.','it depends on *'),
    phrase('condition-p4','昼食は会議の時間によります。','Lunch depends on the meeting time.','* depends on *'),
    phrase('condition-p5','着いたらメッセージしてください。','When you arrive, send me a message.','when *'),
    phrase('condition-p6','寒いときは温かいお茶を飲みます。','When it is cold, I drink hot tea.','when *'),
    phrase('condition-p7','空いていれば窓側に座ります。','If a seat is free, I sit there.','if *'),
    phrase('condition-p8','帰り道は出発時間によります。','The way home depends on our start time.','* depends on *')
  ], [
      talk('condition-t1','What do you do when the weather changes your plans?',
      '天気で予定が変わるとき、どうしますか？',['if *','when *'],['If it rains, I take the train.',
      'When the weather changes, I check the bus times.']),
      talk('condition-t2','What does your lunch choice depend on?',
      '昼食を何にするかは何によりますか？',['it depends on *','* depends on *'],
      ['It depends on how much time I have.','My lunch choice depends on what is nearby.']),
      
      talk('condition-t3','What do you do when you have a busy day?',
      '忙しい日はどうしますか？',['when *','if *'],['When I have a busy day, I make a list.',
      'If I get a break, I take a short walk.'])
  ]),
  unit('comparison', '比べて伝える', 'Compare choices', '二つの選択肢の違いを簡単に伝えます。', 'The bus is slower than the train.', 'バスは電車より時間がかかります。', [
    phrase('comparison-p1','バスは電車より遅いです。','The bus is slower than the train.','* is *er than *'),
    phrase('comparison-p2','この道は前の道より短いです。','This route is shorter than the old route.','* is *er than *'),
    phrase('comparison-p3','朝は夜より静かです。','Mornings are quieter than evenings here.','* are *er than *'),
    phrase('comparison-p4','オンライン会議は電話より気楽です。','Online meetings are more relaxed than calls.','* are more * than *'),
    phrase('comparison-p5','この椅子は前のより快適です。','This chair is more comfortable than the other chair.','* is more * than *'),
    phrase('comparison-p6','この袋は旅行に向いています。','This bag is better for a short trip.','* is better for *'),
    phrase('comparison-p7','大きな部屋より小さな部屋がいいです。','A small room is better for our group.','* is better for *'),
    phrase('comparison-p8','赤ではなく青いペンを使います。','Not the red pen, but the blue pen works for me.','not * but *')
  ], [
      talk('comparison-t1','Which is better for a short trip, a bus or a train?',
      '短い旅行にはバスと電車のどちらがよいですか？',['* is *er than *','* is better for *'],
      ['The train is faster than the bus.','A bus is better for a trip nearby.']),
      
      talk('comparison-t2','Do you prefer a quiet or a busy place to work?',
      '静かな場所とにぎやかな場所のどちらで働きたいですか？',['* is more * than *','* is better for *'],
      ['A quiet place is better for my work.','A quiet room is more comfortable than a cafe.']),
      
      talk('comparison-t3','What do you choose when you have two similar options?',
      '似た選択肢が二つあるとき、どう選びますか？',['* not * but *','* is *er than *'],
      ['I choose the simple one, not the fancy one, but both work.',
      'I pick the closer place because it is easier than driving.'])
  ]),
  unit('facts', '状況を説明する', 'Describe the situation', '場所にあるものや必要なことを伝えます。', 'There are two chairs near the window.', '窓の近くに椅子が二脚あります。', [
    phrase('facts-p1','机の上にメモがあります。','There is a note on the desk.','there is *'),
    phrase('facts-p2','廊下に小さな棚があります。','There is a small shelf in the hall.','there is *'),
    phrase('facts-p3','会議室に窓があります。','There are windows in the meeting room.','there are *'),
    phrase('facts-p4','近くにお店がいくつかあります。','There are a few shops nearby.','there are *'),
    phrase('facts-p5','昼食のあと散歩できます。','We can take a walk after lunch.','we can *'),
    phrase('facts-p6','この部屋で資料を印刷できます。','We can print the pages in this room.','we can *'),
    phrase('facts-p7','明日の会議には新しい資料が必要です。','We need fresh notes for tomorrow’s meeting.','we need *'),
    phrase('facts-p8','旅行には軽い上着が必要です。','We need a light jacket for the trip.','we need *')
  ], [
      talk('facts-t1','What is in a place where you like to work?',
      '好きな作業場所には何がありますか？',['there is *','there are *'],['There is a quiet corner by the window.',
      'There are plants and a small table.']),
      talk('facts-t2','What can you do near your home or office?',
      '家や職場の近くでは何ができますか？',['we can *','there are *'],['We can get lunch at a small cafe.',
      'There are shops where we can buy snacks.']),
      talk('facts-t3','What do you need for a good workday?',
      'よい仕事の日に必要なものは何ですか？',['we need *','we can *'],['We need clear goals and enough time.',
      'We need a quiet place to focus.'])
  ]),
  unit('examples', '例を挙げる', 'Give examples', '具体例を使って話をわかりやすくします。', 'I like simple food, like a warm soup.', '温かいスープのような簡単な食事が好きです。', [
    phrase('examples-p1','例えば、駅まで歩けます。','For example, we can walk to the station.','for example *'),
    phrase('examples-p2','例えば、短いメモが役立ちます。','For example, a short note can help.','for example *'),
    phrase('examples-p3','温かいスープのような食べ物が好きです。','I like food like a warm soup.','* like a *'),
    phrase('examples-p4','小さなカフェのような場所が落ち着きます。','I like places like a small cafe.','* like a *'),
    phrase('examples-p5','例えば、朝に予定を確認します。','For example, I check my plan each morning.','for example *'),
    phrase('examples-p6','会議では紙の資料などを使います。','We use paper notes, such as these.','* such as *'),
    phrase('examples-p7','週末には散歩などを楽しみます。','I enjoy quiet things, such as a walk.','* such as *'),
    phrase('examples-p8','例えば、近くのお店で昼食を買います。','For example, I get lunch at a nearby shop.','for example *')
  ], [
      talk('examples-t1','What is one way to relax after work?',
      '仕事のあとにリラックスする方法を教えてください。',['for example *','* such as *'],
      ['For example, I take a walk after dinner.','I enjoy quiet hobbies, such as drawing.']),
      
      talk('examples-t2','What kind of food do you enjoy?',
      'どんな食べ物が好きですか？',['* like a *','* such as *'],['I like dishes like a warm soup.',
      'I enjoy fresh food, such as fruit.']),
      talk('examples-t3','What helps you stay organized?','整理整頓に役立つものは何ですか？',
      ['for example *','* such as *'],['For example, I write tasks on a note.',
      'I use simple tools, such as a calendar.'])
  ]),
  unit('conclusion', 'まとめる', 'Wrap up an idea', '理由や説明のあとに結論をまとめます。', 'The bus is close, so it works for me.', 'バス停が近いので、私にはちょうどいいです。', [
    phrase('conclusion-p1','雨が降っているので中で食べましょう。','It is raining, so let us eat inside.','* so *'),
    phrase('conclusion-p2','時間がないので短く話します。','We have little time, so I will be brief.','* so *'),
    phrase('conclusion-p3','この道は静かです。だから好きです。','This street is quiet. That is why I like it.','that is why *'),
    phrase('conclusion-p4','準備が簡単です。だから使っています。','It is easy to prepare. That is why I use it.','that is why *'),
    phrase('conclusion-p5','電車は早いのでよく使います。','The train is fast, so I take it often.','* so *'),
    phrase('conclusion-p6','みんな疲れていました。だから早く帰りました。','Everyone was tired. That is why we left early.','that is why *'),
    phrase('conclusion-p7','その店は近いので昼食に便利です。','The shop is close, so it works for lunch.','* so *'),
    phrase('conclusion-p8','彼女は親切でした。だからまた会いたいです。','She was kind. That is why I want to meet again.','that is why *')
  ], [
      talk('conclusion-t1','What is one small change that helps your day?',
      '一日を助ける小さな工夫は何ですか？',['* so *','that is why *'],['I pack my bag early, so mornings feel easy.',
      'The walk is peaceful. That is why I do it.']),
      talk('conclusion-t2','Why do you like a place you visit often?',
      'よく行く場所が好きな理由は何ですか？',['* so *','that is why *'],['It is close, so I go there often.',
      'The staff are friendly. That is why I return.']),
      talk('conclusion-t3','What is a good way to make a meeting useful?',
      '会議を有意義にする方法は何ですか？',['* so *','that is why *'],['We share the goal first, so everyone knows the plan.',
      'We keep it short. That is why the team stays focused.'])
  ]),
    unit('rescue', '言葉に困ったとき', 'Keep talking when a word is missing',
    '言いたい単語が出なくても、説明して会話を続けます。', 'It is like a small box for notes.',
    'メモを入れる小さな箱のようなものです。', [
    phrase('rescue-p1','机の上に置くものがあります。','There is something on the desk.','there is *'),
    phrase('rescue-p2','それは小さな箱のようなものです。','It is like a small box for notes.','it is like a *'),
    phrase('rescue-p3','それを使って紙を切ります。','You use it to cut paper neatly.','you use it to *'),
    phrase('rescue-p4','それは引き出しの中にあります。','It is in the top drawer.','it is in the *'),
    phrase('rescue-p5','それは飲み物を入れるものです。','There is a cup near the sink.','there is *'),
    phrase('rescue-p6','それは小さな車のようなものです。','It is like a small cart with wheels.','it is like a *'),
    phrase('rescue-p7','それを使って書類を運びます。','You use it to carry papers around.','you use it to *'),
    phrase('rescue-p8','それは玄関の近くにあります。','It is in the hall by the door.','it is in the *')
  ], [
      talk('rescue-t1','Describe something you use at work without naming it.',
      '名前を言わずに、職場で使うものを説明してください。',['there is *','it is like a *',
      'you use it to *','it is in the *'],['There is a small tool on my desk. You use it to open boxes.',
      'It is like a little screen. It is in the meeting room.']),
      
      talk('rescue-t2','Describe something useful you carry in your bag.',
      'かばんに入れて持ち歩く便利なものを説明してください。',['there is *','it is like a *',
      'you use it to *'],['There is a small bottle in my bag. You use it to carry water.',
      'It is like a little notebook. I write plans in it.']),
      talk('rescue-t3','Describe an object in your kitchen without naming it.',
      '名前を言わずに、台所にあるものを説明してください。',['there is *','it is like a *',
      'you use it to *','it is in the *'],['There is a tool by the sink. You use it to clean dishes.',
      'It is like a small box. It is in a kitchen drawer.'])
  ])
];
