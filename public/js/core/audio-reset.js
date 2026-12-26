const KEY = 'english-tracker-reset-v1';

function normalize(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { resets: 0, helped: null, needsFreshPage: false, automatic: false, deafResetPages: 0,
      automaticReloads: 0, automaticSkips: 0 };
  }
  return {
    resets: Number.isSafeInteger(value.resets) && value.resets >= 0 ? value.resets : 0,
    helped: value.helped === true || value.helped === false ? value.helped : null,
    needsFreshPage: value.needsFreshPage === true,
    automatic: value.automatic === true,
    deafResetPages: Number.isSafeInteger(value.deafResetPages) && value.deafResetPages >= 0 ? value.deafResetPages : 0,
    automaticReloads: Number.isSafeInteger(value.automaticReloads) && value.automaticReloads >= 0 ? value.automaticReloads : 0,
    automaticSkips: Number.isSafeInteger(value.automaticSkips) && value.automaticSkips >= 0 ? value.automaticSkips : 0
  };
}

export function createAudioReset({ storage } = {}) {
  let state = normalize(null);
  let successCount = 0;
  let attemptCount = 0;
  let hadSuccess = false;
  let hadDeaf = false;
  let countedDeafPage = false;
  try { state = normalize(JSON.parse(storage?.getItem(KEY) || 'null')); } catch {}
  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify(state)); } catch {}
  };
  return {
    state: () => ({ ...state }),
    resetStarted(automatic = false) {
      state.resets += 1;
      state.helped = null;
      state.automatic = automatic;
      if (automatic) state.automaticReloads += 1;
      save();
    },
    result() {
      successCount += 1;
      hadSuccess = true;
      if (state.resets > 0) {
        state.deafResetPages = 0;
        state.helped = true;
      }
      if (successCount >= 2) state.needsFreshPage = false;
      save();
    },
    attempt() {
      attemptCount += 1;
      if (attemptCount === 2 && !countedDeafPage && state.deafResetPages > 0) {
        state.deafResetPages = 0;
        save();
      }
    },
    deaf() {
      hadDeaf = true;
      // One silence may just be a quiet user: a reset failed only when the first try
      // on two reset pages in a row was deaf.
      if (state.resets > 0 && attemptCount <= 1 && !hadSuccess && !countedDeafPage) {
        countedDeafPage = true;
        state.deafResetPages += 1;
        state.helped = state.deafResetPages >= 2 ? false : null;
      }
      if (hadSuccess) state.needsFreshPage = true;
      save();
    },
    canOfferReset: () => state.helped !== false,
    shouldReloadAfterRating: usedAudio => state.needsFreshPage && state.helped !== false && usedAudio,
    shouldStartAutomaticReload() {
      const due = Math.floor(state.automaticReloads / 10);
      if (state.automaticSkips < due) {
        state.automaticSkips += 1;
        save();
        return false;
      }
      return true;
    },
    didHaveDeaf: () => hadDeaf
  };
}

export function isIOS(navigatorLike = {}) {
  return /iPhone|iPad|iPod/i.test(navigatorLike.userAgent || '')
    || (navigatorLike.platform === 'MacIntel' && navigatorLike.maxTouchPoints > 1);
}

export const AUDIO_RESET_KEY = KEY;
