const messages = {
  'not-allowed': 'マイクの使用をこのサイトで許可してください。設定 > 一般 > キーボード > 音声入力も確認してください。',
  'service-not-allowed': '音声サービスを利用できません。サイトのマイク許可と、設定 > 一般 > キーボード > 音声入力を確認してください。',
  'audio-capture': 'マイクを使えません。接続とサイトの許可を確認してください。',
  'no-speech': '音声が聞こえませんでした。もう一度お試しください。',
  timeout: '時間切れです。もう一度お試しください。',
  network: '音声サービスに接続できませんでした。',
  aborted: '音声入力を終了しました。',
  unsupported: 'このブラウザーは音声入力に対応していません。',
  'recorder-not-allowed': '録音を許可してください。設定 > 一般 > キーボード > 音声入力も確認してください。',
  'recorder-unsupported': 'このブラウザーは録音に対応していません。',
  'recorder-error': '録音を開始できませんでした。マイクの許可を確認してください。'
};

export function speechMessage(reason) {
  return messages[reason] ?? '音声を認識できませんでした。もう一度お試しください。';
}
