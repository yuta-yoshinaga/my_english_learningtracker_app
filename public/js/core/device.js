export function isIOS(navigatorLike = {}) {
  return /iPhone|iPad|iPod/i.test(navigatorLike.userAgent || '')
    || (navigatorLike.platform === 'MacIntel' && navigatorLike.maxTouchPoints > 1);
}
