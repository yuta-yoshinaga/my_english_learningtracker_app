import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const appUrl = new URL('../public/js/app.js', import.meta.url).href;
const harness = `
const app = { replaceChildren(...items) { this.children = items; } };
const notice = { hidden: true, span: { textContent: '' }, button: { addEventListener() {} }, querySelector(selector) { return selector === 'span' ? this.span : this.button; } };
class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.listeners = {}; this.classList = { toggle() {} }; this.style = {}; this.hidden = false; this.value = ''; }
  setAttribute() {} addEventListener(name, fn) { this.listeners[name] = fn; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = items; }
  replaceWith(item) { this.replaced = item; }
  remove() {} focus() {} querySelector(selector) {
    if (selector === 'h1') return this.children.flatMap(child => child.children || []).find(child => child.tagName === 'h1') || null;
    return null;
  }
}
const document = globalThis.document = {
  createElement: tag => new Element(tag),
  createTextNode: text => ({ textContent: text, children: [] }),
  querySelector(selector) { return selector === '#app' ? app : selector === '#notice' ? notice : null; },
  addEventListener() {}, visibilityState: 'visible'
};
globalThis.window = { addEventListener() {} };
globalThis.location = { hash: '' };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: {}, storage: {} } });
const data = new Map();
if (process.argv[1] === 'corrupt') data.set('english-tracker-state-v1', '{broken-json');
const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)) };
if (process.argv[1] === 'throwing') Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('blocked'); } });
else globalThis.localStorage = storage;
await import(${JSON.stringify(appUrl)});
if (!app.children.length) process.exitCode = 2;
if (process.argv[1] === 'corrupt') {
  if (data.get('english-tracker-corrupt-backup-v1') !== '{broken-json') process.exitCode = 3;
  const { createStore } = await import(${JSON.stringify(new URL('../public/js/store.js', import.meta.url).href)});
  const store = createStore({ getStorage: () => storage });
  if (!store.save(store.get()) || !data.has('english-tracker-state-v1')) process.exitCode = 4;
}
`;

function launch(mode) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', harness, mode], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
  return result.status;
}

test('app renders with empty storage, corrupt storage, and a throwing localStorage getter', () => {
  assert.equal(launch('empty'), 0);
  assert.equal(launch('corrupt'), 0);
  assert.equal(launch('throwing'), 0);
});
