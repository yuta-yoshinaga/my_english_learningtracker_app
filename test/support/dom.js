// A small DOM for running the whole app in node: just the parts the app uses, no layout and no bubbling.
class TextNode {
  constructor(text) { this.text = String(text); this.parent = null; }
  get textContent() { return this.text; }
  remove() { detach(this); }
}

function listen(listeners, name, listener) {
  listeners[name] ??= [];
  listeners[name].push(listener);
}

function detach(item) {
  if (item.parent) item.parent.childNodes = item.parent.childNodes.filter(child => child !== item);
  item.parent = null;
}

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.parent = null;
    this.childNodes = [];
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
    this.disabled = false;
    this.className = '';
    this.value = '';
    this.type = '';
    this.paused = true;
    const names = () => this.className.split(/\s+/).filter(Boolean);
    this.classList = {
      contains: name => names().includes(name),
      add: name => { if (!names().includes(name)) this.className = [...names(), name].join(' '); },
      toggle: (name, on) => { this.className = [...names().filter(item => item !== name), ...(on ? [name] : [])].join(' '); }
    };
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === 'class') this.className = String(value);
    if (name === 'value' || name === 'type') this[name] = String(value);
  }
  get children() { return this.childNodes.filter(child => child instanceof Element); }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  get textContent() { return this.childNodes.map(child => child.textContent).join(''); }
  set textContent(text) { this.replaceChildren(...(text === '' ? [] : [String(text)])); }
  insertAt(index, items) {
    const nodes = items.map(item => typeof item === 'string' ? new TextNode(item) : item);
    const before = this.childNodes[index] ?? null;
    nodes.forEach(detach);
    const place = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(place, 0, ...nodes);
    for (const item of nodes) item.parent = this;
  }
  append(...items) { this.insertAt(this.childNodes.length, items); }
  prepend(...items) { this.insertAt(0, items); }
  insertBefore(item, before) { this.insertAt(before ? this.childNodes.indexOf(before) : this.childNodes.length, [item]); }
  replaceChildren(...items) { [...this.childNodes].forEach(detach); this.append(...items); }
  replaceWith(item) { this.parent.insertBefore(item, this); detach(this); }
  remove() { detach(this); }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(simple) {
    const [, tag, rest] = simple.match(/^([a-z0-9]*)(.*)$/);
    return (!tag || this.tagName === tag) && (rest.match(/\.[\w-]+/g) ?? []).every(name => this.classList.contains(name.slice(1)));
  }
  querySelectorAll(selector) {
    return selector.trim().split(/\s+/).reduce((scopes, simple) =>
      [...new Set(scopes.flatMap(scope => scope.descendants().filter(item => item.matches(simple))))], [this]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  addEventListener(name, listener) { listen(this.listeners, name, listener); }
  dispatchEvent(event) { for (const listener of this.listeners[event.type] ?? []) listener(event); }
  emit(type) { this.dispatchEvent({ type, preventDefault() {} }); }
  click() {
    if (this.disabled) return;
    this.emit('click');
    if (this.type !== 'submit') return;
    let form = this.parent;
    while (form && form.tagName !== 'form') form = form.parent;
    form?.emit('submit');
  }
  focus() { this.emit('focus'); }
  select() {}
  scrollIntoView() {}
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

const visible = item => { for (let at = item; at; at = at.parent) if (at.hidden) return false; return true; };
let appInstance = 0;

/** Start an isolated app instance and return helpers that act like its user. */
export async function launchApp({ ios = false, transcribe = () => 'text',
  feedback = async () => new Response('{}', { status: 502 }) } = {}) {
  const app = new Element('main');
  const notice = new Element('div');
  notice.hidden = true;
  notice.append(new Element('span'), new Element('button'));
  const windowListeners = {};
  const documentListeners = {};
  const fire = type => { for (const listener of windowListeners[type] ?? []) listener({ type }); };
  const requests = [];
  const spoken = [];
  const tracks = [];
  const clipboard = { text: '', blocked: false };
  const downloads = [];
  const storage = new Map();
  let hash = '';
  let nativeStarts = 0;
  let confirmAnswer = true;

  const define = (name, value) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  define('document', {
    visibilityState: 'visible',
    createElement: tag => {
      const element = new Element(tag);
      if (tag === 'a') element.addEventListener('click', () => downloads.push(element.attributes.download));
      return element;
    },
    createTextNode: text => new TextNode(text),
    querySelector: selector => selector === '#app' ? app : selector === '#notice' ? notice : app.querySelector(selector),
    addEventListener: (name, listener) => listen(documentListeners, name, listener)
  });
  define('window', { addEventListener: (name, listener) => listen(windowListeners, name, listener) });
  define('location', {
    get hash() { return hash; },
    set hash(value) {
      const next = value.startsWith('#') ? value : `#${value}`;
      if (next === hash) return;
      hash = next;
      queueMicrotask(() => fire('hashchange'));
    }
  });
  define('localStorage', { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key) });
  define('confirm', () => confirmAnswer);
  const navigatorLike = {
    userAgent: ios ? 'Mozilla/5.0 (iPhone)' : 'Mozilla/5.0 (X11; Linux) Chrome',
    mediaDevices: { getUserMedia: async () => {
      const track = { live: true, stop() { this.live = false; } };
      tracks.push(track);
      return { getTracks: () => [track] };
    } },
    clipboard: { writeText: async text => { if (clipboard.blocked) throw new Error('blocked'); clipboard.text = text; } }
  };
  define('navigator', navigatorLike);
  define('MediaRecorder', class {
    static isTypeSupported() { return true; }
    constructor() { this.mimeType = 'audio/mp4'; }
    start() {}
    stop() { this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/mp4' }) }); this.onstop?.(); }
  });
  define('SpeechRecognition', class {
    start() {
      nativeStarts += 1;
      queueMicrotask(() => {
        this.onstart?.({});
        const row = [{ transcript: 'I think chat works' }];
        row.isFinal = true;
        this.onresult?.({ results: [row] });
        this.onend?.({});
      });
    }
    stop() {}
    abort() {}
  });
  define('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  // Speech ends at once, so no watchdog timer keeps the test process alive.
  define('speechSynthesis', { getVoices: () => [], cancel() {},
    speak(utterance) { spoken.push([utterance.text, utterance.rate]); queueMicrotask(() => utterance.onend()); } });
  define('fetch', async (path, options) => {
    requests.push(path);
    if (options.headers['x-passcode'] !== 'good') return new Response('{}', { status: 401 });
    if (path === '/api/feedback') return feedback(JSON.parse(options.body), options.signal);
    return path === '/api/check' ? new Response(null, { status: 204 }) : Response.json({ text: await transcribe() });
  });

  await import(`../../public/js/app.js?test-instance=${appInstance++}`);
  const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await new Promise(resolve => setImmediate(resolve)); };
  const all = selector => app.querySelectorAll(selector).filter(visible);
  const labels = () => all('button').map(item => item.textContent);
  const byLabel = (tag, label) => {
    const found = app.descendants().find(item => item.tagName === tag && item.attributes['aria-label'] === label);
    if (!found) throw new Error(`no ${tag} labelled ${label}`);
    return found;
  };
  return {
    app, all, labels, byLabel, settle, notice, requests, spoken, tracks, clipboard, downloads, storage, fire,
    navigator: navigatorLike,
    text: () => app.textContent,
    hash: () => hash,
    nativeStarts: () => nativeStarts,
    answerConfirm: value => { confirmAnswer = value; },
    state: () => JSON.parse(storage.get('english-tracker-state-v1') ?? 'null'),
    /** Tap the visible button whose text starts with the label. */
    async tap(label) {
      const target = all('button').find(item => item.textContent.startsWith(label));
      if (!target) throw new Error(`no button "${label}" among: ${labels().join(' / ')}`);
      target.click();
      await settle();
    },
    async visit(path) { globalThis.location.hash = path; await settle(); }
  };
}
