export const UNITS_ONE = [
  {
    id: 'opinion',
    titleJa: '意見を伝える',
    titleEn: 'Share an opinion',
    goalJa: '仕事や日常のことについて、自分の意見を短く伝えます。',
    tipJa: 'まず I think と better for を口に出して、足りない単語はあとから差し込みましょう。',
    frames: [
      { en: 'I think ___ works better.', ja: '___のほうがうまくいくと思う。' },
      { en: 'I prefer ___ for ___.', ja: '___には___のほうが好き。' }
    ],
    cards: [
      { id: 'opinion-p1', kind: 'phrase', ja: 'ちょっとした質問ならチャットのほうがいいと思う。', en: 'I think chat works better for quick questions.', patterns: ['i think * works better for *'] },
      { id: 'opinion-p2', kind: 'phrase', ja: '議事録を残すならメールのほうがいい。', en: 'Email is better for keeping meeting notes.', patterns: ['* is better for *'] },
      { id: 'opinion-p3', kind: 'phrase', ja: '朝のほうが集中しやすい。', en: 'Mornings are better for getting focused.', patterns: ['* are better for *'] },
      { id: 'opinion-p4', kind: 'phrase', ja: '短い会議のほうがチームには合ってる。', en: 'Short meetings work better for our team.', patterns: ['* work better for *'] },
      { id: 'opinion-p5', kind: 'phrase', ja: 'この予定なら私には都合がいい。', en: 'This schedule works well for me.', patterns: ['* works * for *'] },
      { id: 'opinion-p6', kind: 'phrase', ja: '週末は家で料理するほうが好き。', en: 'I prefer cooking at home on weekends.', patterns: ['i prefer *'] },
      { id: 'opinion-p7', kind: 'phrase', ja: '窓の近くで働くほうが好き。', en: 'I prefer working near a window.', patterns: ['i prefer *'] },
      { id: 'opinion-p8', kind: 'phrase', ja: 'チームにはシンプルな計画が合うと思う。', en: 'I think a simple plan works for our team.', patterns: ['i think * works for *'] },
      { id: 'opinion-t1', kind: 'talk', questionEn: 'Which works better for your team, short or long meetings?', questionJa: 'チームには短い会議と長い会議のどちらが合いますか？', starters: ['Our team does better when ...', 'I think ___ works better because ...', 'We usually prefer ...'], patterns: ['* works better *', '* work better *', '* does better *', '* is better *', '* are better *', 'i prefer *'], models: ['Our team does better with short meetings. We stay focused and finish on time.', 'I think quick check-ins work better because everyone can get back to work.'] },
      { id: 'opinion-t2', kind: 'talk', questionEn: 'What kind of work plan works well for you?', questionJa: 'どんな仕事の予定が自分には合いますか？', starters: ['My week goes better when ...', 'I prefer a plan that ...', 'For busy days, ...'], patterns: ['* works * for *', '* works better *', 'i prefer *', '* helps me *'], models: ['A short plan works well for me. It helps me see what I need to do first.', 'I prefer a simple list for busy days. I can change it when something comes up.'] },
      { id: 'opinion-t3', kind: 'talk', questionEn: 'Do you prefer bringing lunch or eating out?', questionJa: '昼食は持参するのと外で食べるの、どちらが好きですか？', starters: ['Lunch is easier when ...', 'I usually go for ...', 'I prefer ___ because ...'], patterns: ['i prefer *', '* is better *', '* are better *', '* works better *'], models: ['I prefer bringing lunch from home. It saves money and I know what I\'m eating.', 'Eating out is better when my team has time. We get to talk away from our desks.'] }
    ]
  },
  {
    id: 'benefits',
    titleJa: '便利さを説明する',
    titleEn: 'Talk about benefits',
    goalJa: '道具や習慣が何を楽にしてくれるかを具体的に話します。',
    tipJa: 'It saves me ___ は、時間や手間など節約できるものを空欄に入れて使えます。',
    frames: [
      { en: 'It saves me ___.', ja: '___の節約になるんだよね。' },
      { en: 'It makes ___ easier.', ja: 'それで___が楽になる。' }
    ],
    cards: [
      { id: 'benefits-p1', kind: 'phrase', ja: 'この道具は使い方を覚えやすい。', en: 'This tool is easy to learn.', patterns: ['* is easy to *'] },
      { id: 'benefits-p2', kind: 'phrase', ja: 'このアプリは使いやすい。', en: 'This app is easy to use.', patterns: ['* is easy to *'] },
      { id: 'benefits-p3', kind: 'phrase', ja: 'この機械で配送ラベルを印刷できる。', en: 'This machine can print shipping labels.', patterns: ['* can *'] },
      { id: 'benefits-p4', kind: 'phrase', ja: '保温ボトルならコーヒーを温かく保てる。', en: 'A travel mug keeps my coffee warm.', patterns: ['* keeps *'] },
      { id: 'benefits-p5', kind: 'phrase', ja: '共有の予定表が会議を思い出させてくれる。', en: 'A shared calendar helps me remember meetings.', patterns: ['* helps me *'] },
      { id: 'benefits-p6', kind: 'phrase', ja: 'この椅子だと背中がずっと楽になる。', en: 'This chair makes my back feel better.', patterns: ['* makes *'] },
      { id: 'benefits-p7', kind: 'phrase', ja: '早めに昼食を詰めておくと朝の時間を節約できる。', en: 'Packing lunch early saves time in the morning.', patterns: ['* saves *'] },
      { id: 'benefits-p8', kind: 'phrase', ja: '駅まで歩くとけっこう時間がかかる。', en: 'It takes a while to walk to the station.', patterns: ['it takes * to *'] },
      { id: 'benefits-t1', kind: 'talk', questionEn: 'What makes your workday easier?', questionJa: '仕事の日を楽にしてくれるものは何ですか？', starters: ['My day gets easier when ...', '___ helps me ...', 'I use ___ so I can ...'], patterns: ['* helps *', '* makes *', '* can *', '* is easy to *'], models: ['A clear task list helps me stay organized. I can see what\'s urgent at a glance.', 'My calendar makes planning easier. It reminds me before a meeting starts.'] },
      { id: 'benefits-t2', kind: 'talk', questionEn: 'What saves you time during the week?', questionJa: '平日に時間を節約してくれるものは何ですか？', starters: ['I save time by ...', '___ saves me time because ...', 'On workdays, I ...'], patterns: ['* saves *', '* helps me *', '* can *', 'it takes *'], models: ['I pack lunch the night before. It saves me time in the morning.', 'A direct bus helps me get to work faster. I don\'t have to change buses.'] },
      { id: 'benefits-t3', kind: 'talk', questionEn: 'What tool would you like to use more often?', questionJa: 'もっと使いたい道具は何ですか？', starters: ['I would use ___ more if ...', '___ would make it easier to ...', 'One tool I rely on is ...'], patterns: ['* helps *', '* makes *', '* would make *', '* can *', '* is easy to *'], models: ['I would use a voice note app more often. It helps me save ideas while I\'m walking.', 'A second screen would make it easier to compare files. I could keep both open.'] }
    ]
  }
];
