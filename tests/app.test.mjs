import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const solarSource = await readFile(new URL('../solar.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');

function createApp({ stored = null, fetch, geolocation, storageError = false } = {}) {
  const nodes = new Map();
  const warnings = [];
  const canvas = new Proxy({}, {
    get: (_, key) => key === 'createLinearGradient'
      ? () => ({ addColorStop() {} }) : () => {},
    set: () => true,
  });
  const element = id => {
    if (!nodes.has(id)) {
      nodes.set(id, {
        value: '', hidden: false, textContent: '', validity: { valid: true },
        min: '1900-01-01', max: '2100-12-31', width: 660, height: 170,
        classList: { toggle() {} }, setAttribute() {}, removeAttribute() {},
        addEventListener() {}, getContext: () => canvas, reportValidity: () => true,
      });
    }
    return nodes.get(id);
  };
  const context = vm.createContext({
    document: { getElementById: element },
    navigator: { geolocation },
    localStorage: {
      getItem: () => stored,
      setItem: () => { if (storageError) throw new Error('Storage blocked'); },
    },
    fetch, AbortController, setTimeout, clearTimeout, setInterval() {},
    console: { warn: (...args) => warnings.push(args) },
  });
  vm.runInContext(solarSource, context);
  vm.runInContext(appSource, context);
  return { element, context, warnings, run: source => vm.runInContext(source, context) };
}

test('invalid saved coordinates show a warning and use Oslo, without crashing', () => {
  const app = createApp({ stored: '{"lat":999,"lng":10,"name":"Invalid"}' });
  assert.equal(app.element('locationInput').value, 'Oslo');
  assert.match(app.element('status').textContent, /Oslo/);
  assert.equal(app.element('results').hidden, false);
  assert.equal(app.warnings.length, 1);
});

test('selected calendar date is displayed unchanged and invalid dates hide stale results', () => {
  const app = createApp();
  app.element('dateInput').value = '2028-02-29';
  app.run('render()');
  assert.match(app.element('context').textContent, /29\. februar 2028/);
  app.element('dateInput').validity.valid = false;
  app.run('render()');
  assert.equal(app.element('results').hidden, true);
  assert.match(app.element('status').textContent, /gyldig dato/);
});

test('successful search renders polar data even if remembering the place fails', async () => {
  const app = createApp({
    storageError: true,
    fetch: async () => ({ ok: true, json: async () => [
      { lat: '69.6492', lon: '18.9553', display_name: 'Tromsø, Norge' },
    ] }),
  });
  app.element('locationInput').value = 'Tromsø';
  app.element('dateInput').value = '2026-06-21';
  await app.run('searchPlace({ preventDefault() {} })');
  assert.equal(app.element('daylight').textContent, '24:00:00');
  assert.equal(app.element('sunrise').textContent, '–');
  assert.match(app.element('polar').textContent, /Midnattssol/);
  assert.match(app.element('status').textContent, /kunne ikke huske/);
  assert.equal(app.element('results').hidden, false);
});

test('HTTP errors remain visible instead of presenting stale search results', async () => {
  const app = createApp({ fetch: async () => ({ ok: false, status: 429 }) });
  app.element('locationInput').value = 'Bergen';
  await app.run('searchPlace({ preventDefault() {} })');
  assert.match(app.element('status').textContent, /HTTP 429/);
  assert.equal(app.element('results').hidden, true);
});

test('whitespace-only place names never start a network request', async () => {
  let calls = 0;
  const app = createApp({ fetch: async () => { calls++; } });
  app.element('locationInput').value = '   ';
  await app.run('searchPlace({ preventDefault() {} })');
  assert.equal(calls, 0);
  assert.match(app.element('status').textContent, /Skriv et stedsnavn/);
  assert.equal(app.element('results').hidden, true);
});

test('invalid search coordinates show an error rather than calculating NaN times', async () => {
  const app = createApp({ fetch: async () => ({ ok: true, json: async () => [
    { lat: 'missing', lon: '10', display_name: 'Sted' },
  ] }) });
  app.element('locationInput').value = 'Sted';
  await app.run('searchPlace({ preventDefault() {} })');
  assert.match(app.element('status').textContent, /ugyldige koordinater/);
  assert.equal(app.element('results').hidden, true);
});

test('a cancelled slow search cannot replace the newer place', async () => {
  let resolveFirst;
  let count = 0;
  const app = createApp({
    fetch: () => ++count === 1 ? new Promise(resolve => { resolveFirst = resolve; })
      : Promise.resolve({ ok: true, json: async () => [
        { lat: '60.39', lon: '5.32', display_name: 'Bergen, Norge' },
      ] }),
  });
  app.element('locationInput').value = 'Oslo sentrum';
  const first = app.run('searchPlace({ preventDefault() {} })');
  app.element('locationInput').value = 'Bergen';
  await app.run('searchPlace({ preventDefault() {} })');
  resolveFirst({ ok: true, json: async () => [
    { lat: '59.91', lon: '10.75', display_name: 'Oslo, Norge' },
  ] });
  await first;
  assert.equal(app.element('locationInput').value, 'Bergen');
  assert.match(app.element('context').textContent, /Bergen/);
});

test('denied geolocation shows a recovery message and a late callback cannot override manual input', () => {
  let onSuccess, onError;
  const app = createApp({
    geolocation: { getCurrentPosition(success, error) { onSuccess = success; onError = error; } },
  });
  app.run('locate()');
  onError({ code: 1 });
  assert.match(app.element('status').textContent, /avslått/);
  assert.equal(app.element('results').hidden, true);
  app.run('locate(); cancelRequest()');
  app.element('locationInput').value = 'Bergen';
  onSuccess({ coords: { latitude: 59.91, longitude: 10.75 } });
  assert.equal(app.element('locationInput').value, 'Bergen');
});
