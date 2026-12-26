import { isIOS } from '../core/audio-reset.js';

const messages = {
  'no-start': '声を聞き取れませんでした。もう一度「話す」を押してください。',
  'no-result': '声を聞き取れませんでした。もう一度「話す」を押してください。',
  'not-allowed': 'マイクの使用をこのサイトで許可してください。設定 > 一般 > キーボード > 音声入力も確認してください。',
  'service-not-allowed': '音声サービスを利用できません。サイトのマイク許可と、設定 > 一般 > キーボード > 音声入力を確認してください。',
  'audio-capture': 'マイクを使えません。接続とサイトの許可を確認してください。',
  'no-speech': '音声が聞こえませんでした。入力するか、録音してみてください。',
  timeout: '時間切れです。入力するか、録音してみてください。',
  network: '音声サービスに接続できませんでした。',
  aborted: '',
  unsupported: 'このブラウザーは音声入力に対応していません。',
  'no-microphone': 'マイクが見つかりません。',
  failed: '録音を開始できませんでした。',
  'recorder-not-allowed': 'このサイトのマイク許可と、設定 > 一般 > キーボード > 音声入力を確認してください。',
  'recorder-no-microphone': 'マイクが見つかりません。',
  'recorder-failed': '録音を開始できませんでした。',
  'recorder-aborted': '',
  'recorder-unsupported': 'このブラウザーは録音に対応していません。'
};

export function resetFailedHint(navigatorLike = globalThis.navigator) {
  return isIOS(navigatorLike)
    ? '立て直しても声が届きませんでした。Safari のタブを閉じて開き直すか、「キーボードで入力」を押してキーボードのマイクで話してください。'
    : '「キーボードで入力」でも答えられます。';
}

export function speechMessage(reason, navigatorLike = globalThis.navigator) {
  if ((reason === 'no-start' || reason === 'no-result') && isIOS(navigatorLike)) {
    return 'iPhone の Safari の不具合で、声が届いていないようです。';
  }
  return messages[reason] ?? '音声を認識できませんでした。もう一度お試しください。';
}
