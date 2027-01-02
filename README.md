# 英語スピーキング練習

日本語話者向けの、フレーズと文型を声に出して練習する小さなアプリです。

**動作確認はこちら: <https://my-english-learning-tracker.yuta-yoshinaga.workers.dev>**

## iPhoneで使う

[公開 URL](https://my-english-learning-tracker.yuta-yoshinaga.workers.dev) を通常のSafariタブで開いてください。このアプリにはホーム画面用の設定がなく、
通常のSafariタブで動かす想定です。フレーズを聞き、声で回答するか、入力欄に書いて練習できます。
フレーズカードの英文は隠れています。「ヒントを見る」で段階的に、「英文を見る」で一度に開けます。
録音後は「自分の声を聞く」から再生できます。認識や再生の不具合は「設定」>「データ」>「音声の診断情報をコピー」で調べられます。診断情報に話した言葉は含まれず、アプリのバージョンも含まれます。

### 声の扱い

- iPhone と iPad: 「話す」の録音をこのアプリのサーバー (Cloudflare Workers) に送り、Workers AI の Whisper で文字にします。録音も文字もサーバーには保存せず、ログにも残しません。最初の 1 回だけ合言葉の入力が必要です。「録音する」の録音は端末の外に送りません。
- そのほかのブラウザー: ブラウザーの音声認識を使います。このアプリ自体は音声を保存・送信しません。
- 質問カードの回答: 話して文字になった文も、入力した文も、パソコンで入力した場合も、確認を押すと Cloudflare の AI に送ります。回答の文は保存せず、ログにも残しません。利用には合言葉が必要です。

文字起こしや AI の確認に失敗したときは、失敗の種類・番号・時刻だけを Cloudflare に残します。答えの文、録音、合言葉は残しません。

iOS 27 の Safari には、1 つのタブで最初の音声認識しか聞き取れない不具合があります ([326069](https://bugs.webkit.org/show_bug.cgi?id=326069)、[修正 84786](https://github.com/WebKit/WebKit/pull/84786))。そのため iOS ではブラウザーの音声認識を使いません。

## データ

進捗と設定はこの端末のブラウザー内に保存され、端末間では同期されません。Safariでは、サイトを7日間開かないとサイトデータが削除されることがあります。長い休みの前に「設定」からバックアップを書き出すかコピーしてください。

バックアップファイルは「設定」の「バックアップファイルを読み込む」から選びます。コピーしたバックアップは「コピーしたデータを貼り付けて読み込む」の欄に貼り付けて読み込めます。どちらも現在の進捗を置き換える前に確認します。

## 開発とテスト

アプリ本体に依存パッケージはありません。開発用の道具だけ [Bun](https://bun.sh/) で入れます。Node.js 24 も必要です。

```sh
bun install
bun run check   # lint、単体テスト、カバレッジ 80% の確認
bun run e2e     # ブラウザーでのテスト (初回は bunx playwright install chromium-headless-shell webkit)
bun run dev     # ローカルで動かす
```

ローカルの合言葉は、Git に入らない `.dev.vars` に `PASSCODE="..."` と書きます。`bun run dev` でも文字起こしと回答の確認は Cloudflare 上で動き、使用量に数えられます。

## 公開

`main` への変更はプルリクエストで行います。GitHub Actions のテストが通ったものをマージすると、自動で本番に公開し、本番のファイルが `main` と一致するかを確かめます。

公開が確かめられると、`vX.Y.Z` のタグと GitHub のリリースが自動で付きます。番号はコミットの種類で決まり (互換性を壊す変更は先頭、`feat` は真ん中、それ以外は末尾)、アプリの設定画面に出る日付のバージョンはリリースの本文に載ります。

自動公開には、リポジトリの Secrets に次の 2 つが必要です。

- `CLOUDFLARE_API_TOKEN`: 「Edit Cloudflare Workers」テンプレートで作った API トークン
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare のアカウント ID

合言葉は GitHub には置かず、`bunx wrangler secret put PASSCODE` で Worker に登録します (英小文字・数字・記号)。公開し直しても引き継がれます。

## 構成

`public/js/content` に教材、`public/js/core` に採点・進捗・セッション処理、
`public/js/speech` に音声処理、`public/js/ui` に画面部品を置きます。
`worker/index.js` は合言葉を確かめて録音を文字にし、質問カードの回答を確認します。
`public/js/app.js` は起動とhashルーティングを担当します。
設計上の判断は `docs/adr`、開発の決まりは `CLAUDE.md` にあります。
