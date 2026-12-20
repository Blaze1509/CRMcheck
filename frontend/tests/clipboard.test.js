import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { copyText } from '../src/utils/clipboard.js';

const originals = ['navigator', 'document', 'ClipboardItem'].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
afterEach(() => originals.forEach(([name, descriptor]) => (descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name])));

const fakeDocument = result => {
  const state = { selected: null };
  define('document', {
    activeElement: null,
    body: { appendChild() {} },
    createElement: () => ({ style: {}, select() { state.selected = this.value; }, setSelectionRange() {}, remove() {} }),
    execCommand: () => result,
  });
  return state;
};

test('a link that is still loading is reserved in the clipboard before the reply arrives', async () => {
  let item;
  let resolveLink;
  define('ClipboardItem', class { constructor(data) { this.data = data; } });
  define('navigator', { clipboard: { write: async ([written]) => { item = written; await written.data['text/plain']; } } });
  const copying = copyText(new Promise(resolve => { resolveLink = resolve; }));
  assert.ok(item, 'write must be called synchronously, inside the click');
  resolveLink('https://example.test/share/1');
  assert.equal(await copying, true);
  assert.equal(await (await item.data['text/plain']).text(), 'https://example.test/share/1');
});

test('falls back to selection when clipboard access is missing, refused or never answered', async () => {
  for (const clipboard of [undefined, { writeText: () => Promise.reject(new Error('denied')) }, { writeText: () => new Promise(() => {}) }]) {
    define('navigator', { clipboard });
    const state = fakeDocument(true);
    assert.equal(await copyText('link'), true);
    assert.equal(state.selected, 'link');
  }
});

test('reports failure instead of claiming the text was copied', async () => {
  define('navigator', {});
  fakeDocument(false);
  assert.equal(await copyText('link'), false);
  assert.equal(await copyText(Promise.reject(new Error('offline'))), false);
});
