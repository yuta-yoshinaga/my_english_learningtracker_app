const KEY = 'english-tracker-reset-v1';

function normalize(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { resets: 0, helped: null, needsFreshPage: false, automatic: false };
  }
  return {
    resets: Number.isSafeInteger(value.resets) && value.resets >= 0 ? value.resets : 0,
    helped: value.helped === true || value.helped === false ? value.helped : null,
    needsFreshPage: value.needsFreshPage === true,
    automatic: value.automatic === true
  };
}

export function createAudioReset({ storage } = {}) {
  let state = { resets: 0, helped: null, needsFreshPage: false, automatic: false };
  let successCount = 0;
  let hadSuccess = false;
  let hadDeaf = false;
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
      save();
    },
    result() {
      successCount += 1;
      hadSuccess = true;
      if (state.resets > 0) state.helped = true;
      if (successCount >= 2) state.needsFreshPage = false;
      save();
    },
    deaf() {
      hadDeaf = true;
      if (state.resets > 0 && successCount === 0) state.helped = false;
      if (hadSuccess) state.needsFreshPage = true;
      save();
    },
    canOfferReset: () => state.helped !== false,
    shouldReloadAfterRating: usedAudio => state.needsFreshPage && state.helped !== false && usedAudio,
    didHaveDeaf: () => hadDeaf
  };
}

export const AUDIO_RESET_KEY = KEY;
