const KEY = 'english-tracker-passcode-v1';

/** Keep the speech service passcode on this device and check it with the server. */
export function createPasscode({ getStorage = () => globalThis.localStorage,
  fetch: request = (...args) => globalThis.fetch(...args) } = {}) {
  let memory = '';
  try { memory = getStorage()?.getItem(KEY) || ''; } catch {}
  const remember = value => {
    memory = value;
    try {
      if (value) getStorage()?.setItem(KEY, value);
      else getStorage()?.removeItem(KEY);
    } catch {}
  };
  return {
    get: () => memory,
    clear: () => remember(''),
    /** @returns {Promise<'ok'|'passcode-wrong'|'busy'|'server'|'offline'>} */
    async save(text) {
      const value = String(text).normalize('NFKC').trim().toLowerCase();
      // Header values are ASCII only, and so is the passcode.
      if (!/^[\x21-\x7e]+$/.test(value)) return 'passcode-wrong';
      let response;
      try { response = await request('/api/check', { method: 'POST', headers: { 'x-passcode': value } }); }
      catch { return 'offline'; }
      if (response.status === 401) return 'passcode-wrong';
      if (response.status === 429) return 'busy';
      if (!response.ok) return 'server';
      remember(value);
      return 'ok';
    }
  };
}
