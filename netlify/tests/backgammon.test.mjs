import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { handleScores } from '../lib/scores.mjs';

const client = await readFile(new URL('../../backgammon.js', import.meta.url), 'utf8');
const olaClips = ['bravo.mp3', 'det_er_jaevlig_bra.mp3'];
const clips = (await readdir(new URL('../../audio/backgammon/', import.meta.url))).filter(name => !olaClips.includes(name)).sort();
const tick = () => new Promise(resolve => setImmediate(resolve));
const waitFor = async predicate => {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await tick(); }
  throw new Error('Timed out waiting for audio state');
};

class Element {
  value = '';
  hidden = false;
  disabled = false;
  open = true;
  textContent = '';
  dataset = {};
  options = [];
  children = [];
  listeners = {};
  attributes = {};
  style = {
    properties: {},
    setProperty(name, value) { this.properties[name] = value; },
    getPropertyValue(name) { return this.properties[name] ?? ''; },
  };
  classList = { add() {}, remove() {}, contains() { return false; } };
  addEventListener(name, listener) { this.listeners[name] = listener; }
  async fire(name, details = {}) { await this.listeners[name]?.({ preventDefault() {}, ...details }); }
  replaceChildren(...children) { this.options = children; this.children = children; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  querySelectorAll() { return []; }
  querySelector() { return new Element(); }
  focus() { this.focused = true; }
  scrollIntoView() { this.scrolledIntoView = true; }
  showModal() { this.open = true; }
  close() { this.open = false; return this.fire('close'); }
}

async function setup(t, storage = new Map(), { hash = '', unlock = true } = {}) {
  const elements = new Map();
  const el = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const pointButtons = [1, 2, 3].map(points => {
    const button = el(`points${points}`);
    button.dataset.bgPoints = String(points);
    return button;
  });
  el('bgMode').querySelectorAll = selector => selector === '[data-bg-points]' ? pointButtons : [];
  const state = {
    events: [], contexts: [], started: [], clips: [], warnings: [], requests: [],
    random: 0, failSave: false, failAudio: false, failResume: false,
    loseResponse: false, holdSave: null, holdAudio: null, saved: null, revision: 0,
    failStorageRead: false, failStorageWrite: false,
    animationTime: 0, nextFrame: 0, frames: new Map(),
    solExits: 0,
  };
  state.advanceFrame = now => {
    state.animationTime = now;
    const callbacks = [...state.frames.values()];
    state.frames.clear();
    callbacks.forEach(callback => callback(now));
  };
  const motion = {
    matches: false,
    addEventListener(name, listener) { this.listener = listener; },
    change(matches) { this.matches = matches; this.listener(); },
  };
  const document = { getElementById: el, createElement: () => new Element(), hidden: false, listeners: {},
    addEventListener(name, listener) { this.listeners[name] = listener; },
  };
  class AudioContext {
    state = 'suspended';
    destination = {};
    constructor() { state.contexts.push(this); }
    async resume() {
      state.events.push('resume');
      if (state.failResume) throw new Error('Audio blocked');
      this.state = 'running';
    }
    async close() { this.state = 'closed'; }
    async decodeAudioData() { return { duration: 3 }; }
    createBufferSource() {
      const source = { onended: null, stopped: false, buffer: null, connect() {}, disconnect() {},
        start() { state.started.push(source); }, stop() { source.stopped = true; },
      };
      return source;
    }
  }
  const store = {
    async getWithMetadata() {
      return state.saved ? { data: structuredClone(state.saved), etag: String(state.revision) } : null;
    },
    async setJSON(key, data) {
      state.saved = structuredClone(data);
      return { modified: true, etag: String(++state.revision) };
    },
  };
  const fetch = async (url, options = {}) => {
    if (url.startsWith('audio/')) {
      state.clips.push(url.split('/').at(-1));
      if (state.holdAudio) await state.holdAudio;
      if (state.failAudio) return new Response(null, { status: 404 });
      return new Response(new Uint8Array([1, 2, 3]));
    }
    const scoreWrite = options.method === 'POST' && !options.headers['X-Scores-Session'];
    if (scoreWrite) {
      state.events.push('save');
      if (state.holdSave) await state.holdSave;
      if (state.failSave) throw new Error('Storage unavailable');
    }
    state.requests.push(options);
    const request = new Request('https://scores.example' + url, options);
    if (state.cookie) request.headers.set('Cookie', state.cookie);
    const response = await handleScores(request, store, '0478');
    const cookie = response.headers.get('Set-Cookie');
    if (cookie) state.cookie = cookie.includes('Max-Age=0;') ? '' : cookie.split(';')[0];
    if (scoreWrite && state.loseResponse) {
      state.loseResponse = false;
      throw new Error('Response lost after write');
    }
    return response;
  };
  const window = {
    AudioContext, location: new URL('https://scores.example/solmelding/?theme=dark' + hash),
    matchMedia: () => motion,
    performance: { now: () => state.animationTime },
    requestAnimationFrame(callback) { state.frames.set(++state.nextFrame, callback); return state.nextFrame; },
    cancelAnimationFrame(id) { state.frames.delete(id); },
    listeners: {},
    addEventListener(name, listener) { this.listeners[name] = listener; },
    async fire(name) { await this.listeners[name]?.(); },
    history: {
      state: { existing: true },
      entries: [],
      pushState(state, title, url) {
        this.entries.push({ state: this.state, url: window.location.href });
        this.replaceState(state, title, url);
      },
      async back() {
        const previous = this.entries.pop();
        const hash = window.location.hash;
        this.replaceState(previous.state, '', previous.url);
        await window.fire('popstate');
        if (hash !== new URL(previous.url).hash) await window.fire('hashchange');
      },
      replaceState(state, title, url) {
        this.state = structuredClone(state);
        window.location = new URL(url, window.location);
      },
    },
  };
  const math = Object.create(Math);
  math.random = () => state.random;
  el('bgMode').open = false;
  el('bgLuckMeter').open = false;
  el('bgLuckPhoto').open = false;
  el('bgLuckPhotoImage').dataset.src = 'orjan-luck.jpg';
  runInNewContext(client, {
    document, window, Element, Option: function(text, value) { this.value = value; },
    Intl, Date, Math: math, AbortController, setTimeout, clearTimeout, fetch,
    crypto: { randomUUID }, localStorage: {
      getItem(key) {
        if (state.failStorageRead) throw new Error('Storage read blocked');
        return storage.get(key) ?? null;
      },
      setItem(key, value) {
        if (state.failStorageWrite) throw new Error('Storage write blocked');
        storage.set(key, value);
      },
    },
    console: { warn: (...args) => state.warnings.push(args) },
    solStopMusic() {}, solStopNonnaSpeech() {}, solClaimAudioPlayback() {}, solReleaseAudioPlayback() {},
    exitSolMode() { state.solExits++; el('bgMode').close(); },
  });
  t.after(async () => { await el('bgMode').fire('close'); });
  if (hash === '#backgammon') await tick();
  if (unlock) {
    el('bgMode').showModal();
    el('bgPin').value = '0478';
    await el('bgPinForm').fire('submit');
    assert.equal(el('bgPinForm').hidden, true);
  }
  const submit = async (winner, points = 1, loser = winner === 'Ola' ? 'Arnt' : 'Ola') => {
    el('bgWinner').value = winner;
    el('bgLoser').value = loser;
    await el(`points${points}`).fire('click');
    await el('bgResultForm').fire('submit');
  };
  return { state, document, window, el, submit, storage, motion };
}

async function importAggregate(el, winner, loser) {
  const result = { id: randomUUID(), winner, loser, points: 8, at: 1 };
  el('bgImportFile').files = [{ size: 200, text: async () => JSON.stringify({ version: 1, results: [result] }) }];
  await el('bgImportFile').fire('change');
  await el('bgImport').fire('click');
}

test('ordinary score entry automatically rates an upset and shows its reversible transfer in history', async t => {
  const { state, el, submit } = await setup(t);
  const ratingValues = () => el('bgRatings').children.map(row => [row.children[1].textContent, row.children[2].textContent]);
  const before = ratingValues();
  assert.equal(before[0][0], 'Ørjan');
  await el('bgNewResult').fire('click');
  assert(el('bgWinner').focused);
  el('bgMode').scrollTop = 350;
  const requests = state.requests.length;
  await submit('Ola', 2, 'Ørjan');
  await waitFor(() => state.started.length === 1);
  assert.equal(state.requests.length, requests + 1, 'Only the existing result submission is required');
  const result = state.saved.results.at(-1);
  assert(result.rating.delta > 3200, 'An upset gammon gains more than the equal-rating 32 points');
  assert.equal(el('points1').attributes['aria-pressed'], 'true');
  assert.equal(el('points2').attributes['aria-pressed'], 'false');
  assert.equal(el('bgMode').scrollTop, 0);
  const change = (result.rating.delta / 100).toLocaleString('nb-NO', { minimumFractionDigits: 2 });
  const after = Object.fromEntries(ratingValues());
  const initial = Object.fromEntries(before);
  assert.deepEqual(el('bgResultStatus').textContent.split('\n').slice(-2), [
    `Ola +${change} · ${initial.Ola} → ${after.Ola}`,
    `Ørjan −${change} · ${initial.Ørjan} → ${after.Ørjan}`,
  ]);
  assert.match(el('bgHistory').children[0].children[1].textContent, /Ola \+/);
  assert.match(el('bgHistory').children[0].children[2].textContent, /Før registrering: Ola/);
  assert.equal(el('bgUndo').disabled, false);
  await el('bgUndo').fire('click');
  assert.deepEqual(ratingValues(), before);
});

test('lost score responses retry once, including a refresh before retrying the rated result', async t => {
  const { state, el, submit } = await setup(t);
  state.loseResponse = true;
  await submit('Arnt', 3);
  assert.equal(state.saved.results.length, 7);
  assert.equal(state.started.length, 0);
  const saved = structuredClone(state.saved);
  await el('bgRefresh').fire('click');
  await submit('Arnt', 3);
  await waitFor(() => state.started.length === 1);
  assert.deepEqual(state.saved, saved, 'Retry must not duplicate points or rating after refresh');
  assert.match(el('bgResultStatus').textContent, /Rating:/);
});

test('ratings survive authentication and refresh; aggregate scores and late imports do not change rating', async t => {
  const { state, el, submit } = await setup(t);
  await submit('Arnt', 3);
  const before = el('bgRatings').children.map(row => row.children[2].textContent);
  await el('bgMode').close();
  el('bgMode').showModal();
  el('bgPin').value = '0478';
  await el('bgPinForm').fire('submit');
  await el('bgRefresh').fire('click');
  assert.deepEqual(el('bgRatings').children.map(row => row.children[2].textContent), before);
  await importAggregate(el, 'Arnt', 'Ola');
  assert.equal(state.saved.results.at(-1).rating, null);
  assert.deepEqual(el('bgRatings').children.map(row => row.children[2].textContent), before);
  assert.equal(el('bgHistory').children[0].children[1].textContent, 'Kun poeng · uten rating');
  const imported = { id: randomUUID(), winner: 'Ola', loser: 'Ørjan', points: 3, at: 1 };
  el('bgImportFile').files = [{ size: 200, text: async () => JSON.stringify({ version: 1, results: [imported] }) }];
  await el('bgImportFile').fire('change');
  await el('bgImport').fire('click');
  assert.equal(state.saved.results.at(-1).rating, null);
  assert.deepEqual(el('bgRatings').children.map(row => row.children[2].textContent), before);
});

test('Luck-O-Meter turns red above 90%, reveals the photo at completion and preserves scores and sounds', async t => {
  const { state, el, storage } = await setup(t);
  const saved = structuredClone(state.saved), requests = state.requests.length;
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  assert(el('bgLuckMeter').scrolledIntoView, 'The expanded meters are revealed before counting');
  for (const id of ['Orjan', 'Arnt', 'Ola']) assert.equal(el(`bgLuck${id}Bar`).value, 0);
  state.advanceFrame(2600);
  assert.equal(el('bgLuckOrjanBar').value, 83);
  assert.equal(el('bgLuckArntBar').value, 26);
  assert.equal(el('bgLuckOlaBar').value, 5);
  assert.equal(el('bgLuckOrjan').dataset.overload, 'false');
  assert.equal(el('bgLuckPhoto').open, false, 'The photo waits for the full count-up');
  assert.equal(el('bgLuckPhotoImage').src, 'orjan-luck.jpg', 'The photo starts loading while the bars count');
  for (const [percent, heat] of [[90, '0%'], [91, '5%'], [100, '50%']]) {
    state.advanceFrame(5200 * (1 - Math.sqrt(1 - percent / 110)));
    assert.equal(el('bgLuckOrjanBar').value, percent);
    assert.equal(el('bgLuckOrjanBar').style.getPropertyValue('--bg-luck-heat'), heat);
    assert.equal(el('bgLuckOrjanBar').dataset.vibrating, String(percent > 90));
    assert.equal(el('bgLuckPhoto').open, false, 'The photo does not appear at the color threshold');
  }
  assert.match(el('bgLuckStatus').textContent, /Kontrollerer høye utslag/);
  state.advanceFrame(5199);
  assert.equal(el('bgLuckPhoto').open, false, 'The reveal waits the full 5.2 seconds, even after rounding reaches 110');
  state.advanceFrame(5200);
  const finalValues = () => {
    for (const [id, value] of [['Orjan', 110], ['Arnt', 35], ['Ola', 6]]) {
      assert.equal(el(`bgLuck${id}Bar`).value, value);
      assert.equal(el(`bgLuck${id}Value`).textContent, `${value} %`);
      assert.equal(el(`bgLuck${id}Bar`).attributes['aria-valuetext'], `${value} % flaks`);
      assert.equal(el(`bgLuck${id}Bar`).dataset.vibrating, 'false', 'Completed bars stop vibrating');
    }
    assert.equal(el('bgLuckOrjan').dataset.overload, 'true');
    assert.equal(el('bgLuckArnt').dataset.overload, 'false');
    assert.equal(el('bgLuckOla').dataset.overload, 'false');
    assert.match(el('bgLuckStatus').textContent, /Analyse fullført/);
    assert.equal(state.frames.size, 0);
    assert.equal(el('bgLuckPhoto').open, true);
    assert(el('bgLuckPhotoClose').focused);
    assert.equal(el('bgLuckOrjanBar').style.getPropertyValue('--bg-luck-heat'), '100%');
    assert.equal(el('bgLuckArntBar').style.getPropertyValue('--bg-luck-heat'), '0%');
    assert.equal(el('bgLuckOlaBar').style.getPropertyValue('--bg-luck-heat'), '0%');
  };
  finalValues();
  const reopen = async () => {
    el('bgLuckMeter').open = false;
    await el('bgLuckMeter').fire('toggle');
    el('bgLuckMeter').open = true;
    await el('bgLuckMeter').fire('toggle');
  };
  await reopen();
  assert.equal(el('bgLuckOrjanBar').value, 0);
  assert.equal(el('bgLuckPhoto').open, false, 'Reopening hides the previous reveal');
  assert.equal(el('bgLuckOrjanBar').style.getPropertyValue('--bg-luck-heat'), '0%');
  state.advanceFrame(5600);
  await reopen();
  assert.equal(state.frames.size, 1, 'Rapid reopening replaces, rather than stacks, animations');
  state.advanceFrame(10800);
  finalValues();
  assert.deepEqual(state.saved, saved);
  assert.equal(state.requests.length, requests);
  assert.equal(state.contexts.length, 0);
  assert.equal(storage.has('solmelding_backgammon_sounds_v1'), false);
  await el('bgLuckPhotoClose').fire('click');
  assert.equal(el('bgLuckPhoto').open, false);
  assert.equal(el('bgMode').open, true, 'Closing the photo leaves the room open');
  assert.equal(el('bgPinForm').hidden, true, 'Closing the photo preserves the unlocked session');
});

test('Back returns to Overview without logging out, discarding drafts or allowing a late luck popup', async t => {
  const { el, state, window } = await setup(t, new Map(), { hash: '#backgammon' });
  const requests = state.requests.length;
  assert.equal(el('bgBack').hidden, false);
  await el('points2').fire('click');
  for (const view of ['Result', 'Stats', 'History']) {
    await el('bgTab' + view).fire('click');
    await el('bgBack').fire('click');
    assert.equal(el('bgMode').open, true);
    assert.equal(el('bgPinForm').hidden, true);
    assert.equal(el('bgOverviewPanel').hidden, false);
    assert.equal(el('bgTabOverview').attributes['aria-selected'], 'true');
    assert.equal(el('points2').attributes['aria-pressed'], 'true');
    assert.equal(window.location.hash, '#backgammon');
    assert(el('bgTitle').focused);
  }
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  state.advanceFrame(4000);
  assert.equal(el('bgLuckOrjanBar').dataset.vibrating, 'true');
  await el('bgBack').fire('click');
  assert.equal(el('bgLuckMeter').open, false);
  assert.equal(state.frames.size, 0);
  state.advanceFrame(6000);
  assert.equal(el('bgLuckPhoto').open, false);
  assert.equal(state.solExits, 0);
  assert.equal(state.requests.length, requests, 'Back is navigation, not another PIN or score request');
  await el('bgClose').fire('click');
  assert.equal(state.solExits, 1, 'Only the explicit Solservice button exits to the front page');
  assert.equal(el('bgMode').open, false);
  assert.equal(el('bgBack').hidden, true);
  assert.equal(window.location.hash, '');
  assert(el('solHero').focused);
});

test('phone history Back returns to Overview repeatedly without another PIN or accumulating entries', async t => {
  for (const hash of ['#backgammon', '']) {
    const { el, window, state } = await setup(t, new Map(), { hash });
    const requests = state.requests.length;
    await el('points3').fire('click');
    for (const view of ['Result', 'Stats', 'History', 'Overview']) {
      await el('bgTab' + view).fire('click');
      await window.history.back();
      assert.equal(el('bgOverviewPanel').hidden, false);
      assert.equal(el('bgMode').open, true);
      assert.equal(el('bgScores').hidden, false);
      assert.equal(el('points3').attributes['aria-pressed'], 'true');
      assert.equal(window.location.hash, '#backgammon');
      assert.equal(window.history.entries.length, 1);
      assert.equal(state.requests.length, requests);
    }
    await el('bgClose').fire('click');
    await window.history.back();
    assert.equal(window.location.hash, '');
    assert.equal(el('bgMode').open, false);
    assert.equal(state.solExits, 1);
  }
});

test('modal Back protects unlocked scores even when the browser forces the dialog closed', async t => {
  const { el, state } = await setup(t, new Map(), { hash: '#backgammon', unlock: false });
  let prevented = false;
  const cancel = cancelable => el('bgMode').fire('cancel', { cancelable, preventDefault() { prevented = true; } });
  await cancel(true);
  assert.equal(prevented, false, 'The PIN dialog can still be dismissed');
  el('bgPin').value = '0478';
  await el('bgPinForm').fire('submit');
  await el('bgTabStats').fire('click');
  await cancel(true);
  assert(prevented);
  assert.equal(el('bgOverviewPanel').hidden, false);
  await el('bgTabHistory').fire('click');
  await cancel(false);
  await el('bgMode').close();
  assert.equal(el('bgMode').open, true);
  assert.equal(el('bgScores').hidden, false);
  assert.equal(el('bgOverviewPanel').hidden, false);
  assert.equal(state.requests.length, 2);
  await el('bgClose').fire('click');
  assert.equal(el('bgMode').open, false);
});

test('Luck-O-Meter respects reduced motion on entry and when the preference changes mid-animation', async t => {
  const { state, el, motion } = await setup(t);
  motion.change(true);
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  assert.equal(state.frames.size, 0);
  assert.equal(el('bgLuckOrjanBar').value, 110);
  assert.equal(el('bgLuckArntBar').value, 35);
  assert.equal(el('bgLuckOlaBar').value, 6);
  assert.equal(el('bgLuckPhoto').open, true, 'Reduced motion reveals the photo immediately');
  assert.equal(el('bgLuckOrjanBar').dataset.vibrating, 'false');
  motion.change(false);
  el('bgLuckMeter').open = false;
  await el('bgLuckMeter').fire('toggle');
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  state.advanceFrame(500);
  assert(el('bgLuckOrjanBar').value < 110);
  motion.change(true);
  assert.equal(state.frames.size, 0);
  assert.equal(el('bgLuckOrjanBar').value, 110);
  assert.equal(el('bgLuckPhoto').open, true, 'A preference change completes the reveal without animation');
});

test('Luck-O-Meter stops work when collapsed, navigated away, hidden or closed', async t => {
  for (const exit of ['collapse', 'view', 'hidden', 'close']) {
    const { state, el, document } = await setup(t);
    el('bgLuckMeter').open = true;
    await el('bgLuckMeter').fire('toggle');
    state.advanceFrame(4000);
    assert.equal(state.frames.size, 1);
    assert.equal(el('bgLuckOrjanBar').dataset.vibrating, 'true');
    if (exit === 'collapse') {
      el('bgLuckMeter').open = false;
      await el('bgLuckMeter').fire('toggle');
    } else if (exit === 'view') await el('bgTabStats').fire('click');
    else if (exit === 'hidden') {
      document.hidden = true;
      document.listeners.visibilitychange();
    } else await el('bgMode').close();
    assert.equal(state.frames.size, 0, exit);
    assert.equal(el('bgLuckOrjanBar').value, 110, exit);
    assert.equal(el('bgLuckPhoto').open, false, 'Interrupted counts do not reveal the photo: ' + exit);
    assert.equal(el('bgLuckOrjanBar').dataset.vibrating, 'false', 'Interrupted bars stop vibrating');
    await el('bgLuckMeter').fire('toggle');
    assert.equal(state.frames.size, 0, 'Hidden content cannot start another animation: ' + exit);
  }
});

test('photo popup closes with its room and reports image loading failures', async t => {
  const { state, el } = await setup(t);
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  await el('bgLuckPhotoImage').fire('error');
  assert.equal(el('bgLuckPhotoImage').dataset.ready, 'false');
  assert.equal(el('bgLuckPhotoStatus').dataset.error, 'true');
  assert.match(el('bgLuckPhotoStatus').textContent, /Bildet kunne ikke lastes/);
  await el('bgLuckPhotoImage').fire('load');
  assert.equal(el('bgLuckPhotoImage').dataset.ready, 'true', 'The photo can fade in only after loading');
  assert.equal(el('bgLuckPhotoStatus').textContent, '');
  state.advanceFrame(5200);
  assert.equal(el('bgLuckPhoto').open, true);
  await el('bgMode').close();
  assert.equal(el('bgLuckPhoto').open, false, 'No orphaned modal remains after closing the room');
});

test('the reveal recognizes an already loaded photo even without a load event', async t => {
  const { state, el } = await setup(t);
  const image = el('bgLuckPhotoImage');
  assert(!image.src);
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  image.complete = true;
  image.naturalWidth = 896;
  state.advanceFrame(5200);
  assert.equal(el('bgLuckPhoto').open, true);
  assert.equal(image.dataset.ready, 'true');
  assert.equal(el('bgLuckPhotoStatus').textContent, '');
});

test('reopening after a failed photo download requests the image again', async t => {
  const { el, motion } = await setup(t);
  const image = el('bgLuckPhotoImage'), meter = el('bgLuckMeter');
  const requests = [];
  Object.defineProperty(image, 'src', { get: () => requests.at(-1), set: url => requests.push(url) });
  motion.change(true);
  meter.open = true;
  await meter.fire('toggle');
  await image.fire('error');
  meter.open = false;
  await meter.fire('toggle');
  meter.open = true;
  await meter.fire('toggle');
  assert.deepEqual(requests, ['orjan-luck.jpg', 'orjan-luck.jpg']);
  assert.equal(el('bgLuckPhotoStatus').textContent, 'Laster bildet …');
  await image.fire('load');
  assert.equal(image.dataset.ready, 'true');
  assert.equal(el('bgLuckPhotoStatus').textContent, '');
});

test('a late photo load keeps the reveal pending until the image is ready', async t => {
  const { state, el } = await setup(t);
  el('bgLuckMeter').open = true;
  await el('bgLuckMeter').fire('toggle');
  state.advanceFrame(5200);
  assert.equal(el('bgLuckPhoto').open, true);
  assert.equal(el('bgLuckPhotoStatus').textContent, 'Laster bildet …');
  assert.notEqual(el('bgLuckPhotoImage').dataset.ready, 'true');
  await el('bgLuckPhotoImage').fire('load');
  assert.equal(el('bgLuckPhotoImage').dataset.ready, 'true');
  assert.equal(el('bgLuckPhotoStatus').textContent, '');
});

test('direct link checks for a session but shows no scores without authentication', async t => {
  const { state, el, window } = await setup(t, new Map(), { hash: '#backgammon', unlock: false });
  assert.equal(el('bgMode').open, true);
  assert.equal(el('bgPinForm').hidden, false);
  assert.equal(el('bgScores').hidden, true);
  assert.equal(el('bgBack').hidden, true, 'Overview navigation is unavailable before PIN approval');
  assert(el('bgPin').focused);
  assert.equal(state.requests.length, 1);
  assert.equal(state.requests[0].headers['X-Scores-Pin'], undefined);
  el('bgPin').value = 'wrong';
  await el('bgPinForm').fire('submit');
  assert.equal(el('bgPin').attributes['aria-invalid'], 'true');
  assert.equal(el('bgScores').hidden, true);
  el('bgPin').value = '0478';
  await el('bgPinForm').fire('submit');
  assert.equal(el('bgScores').hidden, false);
  await el('points2').fire('click');
  await window.fire('hashchange');
  assert.equal(el('bgScores').hidden, false, 'An already-open room is not locked again');
  assert.equal(el('points2').attributes['aria-pressed'], 'true');
  await el('bgClose').fire('click');
  assert.equal(el('bgMode').open, false);
  assert.equal(el('bgScores').hidden, true);
  assert.equal(window.location.href, 'https://scores.example/solmelding/?theme=dark');
  assert.deepEqual(window.history.state, { existing: true });
});

test('fragment navigation opens and closes the room while preserving unrelated anchors', async t => {
  const { state, el, window } = await setup(t, new Map(), { hash: '#hzResults', unlock: false });
  assert.equal(el('bgMode').open, false);
  window.location.hash = '#backgammon';
  await window.fire('hashchange');
  await tick();
  assert.equal(el('bgMode').open, true);
  el('bgPin').value = '0478';
  await el('bgPinForm').fire('submit');
  window.location.hash = '#hzResults';
  await window.fire('hashchange');
  assert.equal(el('bgMode').open, false);
  assert.equal(el('bgScores').hidden, true);
  assert.equal(el('bgPin').value, '');
  assert.equal(window.location.hash, '#hzResults');
  const requests = state.requests.length;
  window.location.hash = '#backgammon';
  await window.fire('hashchange');
  await tick();
  assert.equal(el('bgMode').open, true);
  assert.equal(el('bgPinForm').hidden, true, 'Returning with a valid cookie restores the room');
  assert.equal(state.requests.length, requests + 1);
});

test('leaving keeps this browser signed in, while explicit logout revokes the session', async t => {
  const { state, el, window, submit } = await setup(t, new Map(), { hash: '#backgammon' });
  const reopen = async () => {
    await el('bgClose').fire('click');
    window.location.hash = '#backgammon';
    await window.fire('hashchange');
    await tick();
  };
  await reopen();
  assert.equal(el('bgScores').hidden, false);
  await submit('Ola');
  assert.equal(state.saved.results.length, 7);
  assert.equal(state.requests.filter(request => request.headers['X-Scores-Pin']).length, 1);
  await el('bgLogout').fire('click');
  assert.equal(state.saved.sessions.length, 0);
  assert.equal(el('bgScores').hidden, true);
  assert.equal(el('bgPinForm').hidden, false);
  assert.equal(el('bgPin').value, '');
  await reopen();
  assert.equal(el('bgPinForm').hidden, false);
  assert.equal(el('bgScores').hidden, true);
});

test('an expired session locks the room on the next score request without saving', async t => {
  const { state, el, submit } = await setup(t);
  state.saved.sessions[0].expires = Date.now() - 1;
  await submit('Ola');
  assert.equal(state.saved.results.length, 6);
  assert.equal(el('bgPinForm').hidden, false);
  assert.equal(el('bgScores').hidden, true);
  assert.match(el('bgPinError').textContent, /utløpt/);
  assert.equal(el('bgPin').disabled, false);
});

test('Arnt and Ørjan share shuffled rounds of all 16 clips without repeats, even with fixed randomness', async t => {
  const { state, submit, el } = await setup(t);
  assert.equal(clips.length, 16);
  for (let index = 0; index < clips.length * 3; index++) {
    await submit(index % 2 ? 'Ørjan' : 'Arnt', 3);
    await waitFor(() => state.started.length === index + 1);
    assert.equal(state.saved.results.length, 7 + index);
    assert.equal(el('bgSoundControl').textContent, 'Stopp lyd');
    assert.equal(el('bgResultStatus').textContent.startsWith('Lagret:'), true);
  }
  for (let start = 0; start < state.clips.length; start += clips.length) {
    assert.deepEqual(state.clips.slice(start, start + clips.length).sort(), clips);
  }
  assert(state.clips.every((clip, index) => !index || clip !== state.clips[index - 1]));
  assert(state.started.slice(0, -1).every(source => source.stopped));
  assert.deepEqual(state.events.slice(0, 2), ['resume', 'save']);
  const last = state.started.at(-1);
  last.onended();
  assert.equal(el('bgSoundControl').hidden, true);
  assert(state.contexts.every(context => context.state === 'closed'));
});

test('Ola wins randomly use only his two clips after confirmation, once regardless of points or retry', async t => {
  for (const clip of olaClips) await readFile(new URL(`../../audio/backgammon/${clip}`, import.meta.url));
  const { state, submit, el } = await setup(t);
  let release;
  state.holdSave = new Promise(resolve => { release = resolve; });
  const pending = submit('Ola', 3);
  await tick();
  assert.equal(state.started.length, 0);
  assert.equal(state.clips.length, 0);
  state.loseResponse = true;
  release();
  await pending;
  assert.equal(state.started.length, 0);
  assert.equal(state.saved.results.length, 7);
  state.holdSave = null;
  await submit('Ola', 3);
  await waitFor(() => state.started.length === 1);
  assert.equal(state.saved.results.length, 7);
  assert(olaClips.includes(state.clips[0]));
  assert.match(el('bgResultStatus').textContent, /^Lagret: Ola \+3 poeng mot Arnt\.\nRating:\nOla \+/);
  state.random = 0.99;
  await submit('Ola');
  await waitFor(() => state.started.length === 2);
  assert.deepEqual([...state.clips].sort(), olaClips);
  assert.equal(state.started[0].stopped, true);
});

test('refresh, imports and undo stay silent', async t => {
  const { state, el } = await setup(t);
  await el('bgRefresh').fire('click');
  const result = { id: randomUUID(), winner: 'Arnt', loser: 'Ola', points: 2, at: Date.now() };
  el('bgImportFile').files = [{ size: 200, text: async () => JSON.stringify({ version: 1, results: [result] }) }];
  await el('bgImportFile').fire('change');
  await el('bgImport').fire('click');
  await el('bgUndo').fire('click');
  assert.equal(state.saved.results.length, 6);
  assert.equal(state.contexts.length, 0);
  assert.equal(state.clips.length, 0);
  assert.equal(state.started.length, 0);
});

test('no clip starts until confirmation; failed saves are silent and retries play only once', async t => {
  const { state, submit, el } = await setup(t);
  let release;
  state.holdSave = new Promise(resolve => { release = resolve; });
  const pending = submit('Arnt');
  await tick();
  assert.equal(state.started.length, 0);
  assert.equal(state.clips.length, 0);
  state.failSave = true;
  release();
  await pending;
  assert.equal(state.started.length, 0);
  assert(state.contexts.every(context => context.state === 'closed'));
  state.failSave = false;
  state.holdSave = null;
  state.loseResponse = true;
  await submit('Arnt');
  assert.equal(state.saved.results.length, 7);
  assert.equal(state.started.length, 0);
  await submit('Arnt');
  await waitFor(() => state.started.length === 1);
  assert.equal(state.saved.results.length, 7);
  await el('bgRefresh').fire('click');
  assert.equal(state.started.length, 1);
});

test('sound errors preserve a successful save and allow audio-only retry', async t => {
  const { state, submit, el } = await setup(t);
  state.failAudio = true;
  await submit('Ørjan');
  await waitFor(() => el('bgSoundControl').textContent === 'Spill av lyd');
  assert.equal(state.saved.results.length, 7);
  assert.match(el('bgResultStatus').textContent, /^Lagret: Ørjan \+1 poeng mot Ola\.\nRating:\nØrjan \+/);
  assert.equal(el('bgSoundStatus').dataset.error, 'true');
  state.failAudio = false;
  await el('bgSoundControl').fire('click');
  await waitFor(() => state.started.length === 1);
  assert.equal(state.saved.results.length, 7);
  assert.equal(state.clips[0], state.clips[1]);
  await el('bgSoundControl').fire('click');
  assert.equal(state.started[0].stopped, true);
  assert.equal(el('bgSoundControl').hidden, true);
});

test('blocked audio never blocks score submission or causes unhandled rejection', async t => {
  const { state, submit, el } = await setup(t);
  state.failResume = true;
  await submit('Arnt');
  await waitFor(() => el('bgSoundControl').textContent === 'Spill av lyd');
  assert.equal(state.saved.results.length, 7);
  assert.equal(state.started.length, 0);
  state.failResume = false;
  await el('bgSoundControl').fire('click');
  await waitFor(() => state.started.length === 1);
  assert.equal(state.saved.results.length, 7);
});

test('closing during save or audio download prevents late playback', async t => {
  for (const stage of ['holdSave', 'holdAudio']) {
    const { state, submit, el } = await setup(t);
    let release;
    state[stage] = new Promise(resolve => { release = resolve; });
    const pending = submit('Arnt');
    await tick();
    el('bgMode').open = false;
    await el('bgMode').fire('close');
    release();
    await pending;
    await tick();
    assert.equal(state.started.length, 0);
    assert(state.contexts.every(context => context.state === 'closed'));
    assert.equal(el('bgSoundControl').hidden, true);
  }
});

test('hiding the page stops sound and returning does not replay it', async t => {
  const { state, document, submit, el } = await setup(t);
  await submit('Arnt');
  await waitFor(() => state.started.length === 1);
  document.hidden = true;
  document.listeners.visibilitychange();
  assert.equal(state.started[0].stopped, true);
  assert.equal(el('bgSoundControl').hidden, true);
  document.hidden = false;
  document.listeners.visibilitychange();
  assert.equal(state.started.length, 1);
});

test('sound rounds survive reloads, independent tabs and interleaved winner pools', async t => {
  const first = await setup(t);
  await first.submit('Arnt');
  await waitFor(() => first.state.started.length === 1);
  const second = await setup(t, first.storage);
  await second.submit('Ørjan');
  await waitFor(() => second.state.started.length === 1);
  await first.submit('Arnt');
  await waitFor(() => first.state.started.length === 2);
  assert.equal(new Set([...first.state.clips, ...second.state.clips]).size, 3);
  await first.submit('Ola');
  await waitFor(() => first.state.started.length === 3);
  await second.submit('Ola');
  await waitFor(() => second.state.started.length === 2);
  await first.submit('Ola');
  await waitFor(() => first.state.started.length === 4);
  assert.notEqual(first.state.clips[2], second.state.clips[1]);
  assert.equal(first.state.clips[2], first.state.clips[3]);
  assert.equal(first.storage.size, 1, 'Only the sound-order preference is stored locally');
});

test('a newly shuffled round never starts with the previous round’s final clip', async t => {
  const storage = new Map([['solmelding_backgammon_sounds_v1', JSON.stringify({
    ola: { remaining: [], last: 'det_er_jaevlig_bra' },
    others: { remaining: [], last: 'hitler_nein' },
  })]]);
  const { submit, state } = await setup(t, storage);
  await submit('Arnt');
  await waitFor(() => state.started.length === 1);
  assert.notEqual(state.clips[0], 'hitler_nein.mp3');
  await submit('Ola');
  await waitFor(() => state.started.length === 2);
  assert.equal(state.clips[1], 'bravo.mp3');
});

test('Ola alternates through multiple rounds with either randomly chosen first clip', async t => {
  const firstClips = [];
  for (const random of [0, 0.99]) {
    const { state, submit } = await setup(t);
    state.random = random;
    for (let index = 0; index < 8; index++) {
      await submit('Ola');
      await waitFor(() => state.started.length === index + 1);
    }
    firstClips.push(state.clips[0]);
    assert(state.clips.every((clip, index) => olaClips.includes(clip)
      && (!index || clip !== state.clips[index - 1])));
  }
  assert.notEqual(...firstClips);
});

test('blocked or malformed audio storage keeps a nonrepeating in-memory round and still saves scores', async t => {
  for (const failure of ['read', 'write', 'malformed', 'stale-write']) {
    const storage = new Map();
    if (failure === 'malformed') storage.set('solmelding_backgammon_sounds_v1', '{"ola":null}');
    if (failure === 'stale-write') storage.set('solmelding_backgammon_sounds_v1', JSON.stringify({
      ola: { remaining: ['bravo'], last: 'det_er_jaevlig_bra' },
      others: { remaining: [], last: null },
    }));
    const { state, submit } = await setup(t, storage);
    state.failStorageRead = failure === 'read';
    state.failStorageWrite = failure === 'write' || failure === 'stale-write';
    for (let index = 0; index < 4; index++) {
      await submit('Ola');
      await waitFor(() => state.started.length === index + 1);
    }
    assert(state.clips.every((clip, index) => !index || clip !== state.clips[index - 1]));
    assert.equal(state.saved.results.length, 10);
    assert.equal(state.warnings.length, 1);
  }
});

test('unconfirmed scores and silent operations do not consume sounds; audio-only retries keep their clip', async t => {
  const { state, submit, el, storage } = await setup(t);
  state.failSave = true;
  await submit('Arnt');
  assert.equal(storage.size, 0);
  state.failSave = false;
  state.failAudio = true;
  await submit('Arnt');
  await waitFor(() => el('bgSoundControl').textContent === 'Spill av lyd');
  const savedOrder = storage.get('solmelding_backgammon_sounds_v1');
  state.failAudio = false;
  await el('bgSoundControl').fire('click');
  await waitFor(() => state.started.length === 1);
  assert.equal(storage.get('solmelding_backgammon_sounds_v1'), savedOrder);
  assert.equal(state.clips[0], state.clips[1]);
  await el('bgRefresh').fire('click');
  await el('bgUndo').fire('click');
  assert.equal(storage.get('solmelding_backgammon_sounds_v1'), savedOrder);
});

test('statistics count each starting point as a regular win and exclude later aggregate totals', async t => {
  const { state, submit, el } = await setup(t);
  const rows = () => el('bgStatsRows').children.map(row => row.children.slice(1).map(cell => cell.textContent));
  const metrics = () => el('bgStatsMetrics').children.map(card => card.children[1].textContent);
  assert.deepEqual(rows(), [['26', '34'], ['0', '0'], ['0', '0']]);
  assert.deepEqual(metrics(), ['26', '34', '43 %']);
  await submit('Ola', 1);
  await submit('Ola', 2);
  await submit('Ola', 2);
  await submit('Ola', 3);
  await submit('Arnt', 2);
  await submit('Ola', 3, 'Ørjan');
  await submit('Ørjan', 1);
  await submit('Arnt', 3, 'Ørjan');
  await importAggregate(el, 'Ola', 'Arnt');
  assert.deepEqual(rows(), [['27', '35'], ['2', '1'], ['2', '0']]);
  assert.deepEqual(metrics(), ['31', '36', '46 %']);
  assert.equal(el('bgStatsSummary').textContent, '67 partier inkl. startpoeng · 37–37 poeng.');
  el('bgStatsOpponent').value = 'Arnt';
  await el('bgStatsOpponent').fire('change');
  assert.equal(el('bgStatsCaption').textContent, 'Ola mot Arnt · antall seire etter type');
  assert.deepEqual(rows(), [['23', '18'], ['2', '1'], ['1', '0']]);
  assert.deepEqual(metrics(), ['26', '19', '58 %']);
  assert.equal(el('bgStatsExcluded').textContent, 'Andre poeng utenfor statistikken (Ola–Arnt): 8–0.');
  assert.equal(el('bgTotals').children[1].children[1].textContent, '45', 'All points remain on the main scoreboard');
  el('bgStatsPlayer').value = 'Arnt';
  await el('bgStatsPlayer').fire('change');
  assert.equal(el('bgStatsOpponent').value, '');
  assert.deepEqual(el('bgStatsOpponent').options.map(option => option.value), ['', 'Ola', 'Ørjan']);
  el('bgStatsOpponent').value = 'Ola';
  await el('bgStatsOpponent').fire('change');
  assert.deepEqual(rows(), [['18', '23'], ['1', '2'], ['0', '1']]);
  assert.deepEqual(metrics(), ['19', '26', '42 %']);
  assert.equal(state.saved.results.length, 15);
});

test('statistics follow authoritative refresh, import, retries and undo without duplicate games', async t => {
  const { state, submit, el } = await setup(t);
  const gammons = () => el('bgStatsRows').children[1].children[1].textContent;
  state.loseResponse = true;
  await submit('Ola', 2);
  assert.equal(gammons(), '0', 'Unconfirmed responses do not fabricate updates');
  await submit('Ola', 2);
  assert.equal(gammons(), '1');
  const result = { id: randomUUID(), winner: 'Ola', loser: 'Arnt', points: 2, at: Date.now() };
  el('bgImportFile').files = [{ size: 200, text: async () => JSON.stringify({ version: 1, results: [result] }) }];
  await el('bgImportFile').fire('change');
  await el('bgImport').fire('click');
  assert.equal(gammons(), '2');
  await el('bgUndo').fire('click');
  assert.equal(gammons(), '1');
  state.saved.results.push({ ...result, id: randomUUID(), seed: false, rating: null });
  await el('bgRefresh').fire('click');
  assert.equal(gammons(), '2', 'Another client’s saved game appears on refresh');
  assert(el('bgHistory').children[0].textContent.includes('Gammon'));
});

test('tab navigation maintains one active panel, keyboard order and unsaved form values', async t => {
  const { el } = await setup(t);
  const names = ['Overview', 'Result', 'Stats', 'History'];
  const panels = ['bgOverviewPanel', 'bgResultPanel', 'bgStatsPanel', 'bgHistoryView'];
  const active = name => {
    names.forEach((view, index) => {
      assert.equal(el('bgTab' + view).attributes['aria-selected'], String(view === name));
      assert.equal(el('bgTab' + view).tabIndex, view === name ? 0 : -1);
      assert.equal(el(panels[index]).hidden, view !== name);
    });
  };
  await el('bgTabOverview').fire('click');
  active('Overview');
  await el('bgNewResult').fire('click');
  active('Result');
  assert(el('bgWinner').focused);
  await el('points2').fire('click');
  assert.match(el('bgResultPreview').textContent, /2 poeng mot Ola\. Gammon\./);
  await el('bgTabResult').fire('keydown', { key: 'ArrowRight' });
  active('Stats');
  assert(el('bgTabStats').focused);
  await el('bgTabStats').fire('keydown', { key: 'End' });
  active('History');
  await el('bgTabHistory').fire('keydown', { key: 'ArrowRight' });
  active('Overview');
  await el('bgTabOverview').fire('keydown', { key: 'ArrowLeft' });
  active('History');
  await el('bgTabHistory').fire('keydown', { key: 'Home' });
  active('Overview');
  assert.equal(el('points2').attributes['aria-pressed'], 'true', 'Navigation preserves the draft');
});

test('matchup buttons open exact head-to-head stats and leaderboard handles ties honestly', async t => {
  const { el, submit } = await setup(t);
  assert.equal(el('bgTotals').children[1].dataset.leader, 'true');
  assert.equal(el('bgTotals').children[1].children[2].textContent, 'I ledelsen');
  assert.equal(el('bgHistoryEmpty').hidden, false);
  await submit('Arnt', 3);
  assert.equal(el('bgHistoryEmpty').hidden, true);
  for (const index of [0, 1]) {
    assert.equal(el('bgTotals').children[index].dataset.leader, 'true');
    assert.equal(el('bgTotals').children[index].children[2].textContent, 'Delt ledelse');
  }
  for (const [index, player, opponent] of [[0, 'Arnt', 'Ola'], [1, 'Arnt', 'Ørjan'], [2, 'Ørjan', 'Ola']]) {
    await el('bgPairs').children[index].fire('click');
    assert.equal(el('bgStatsPlayer').value, player);
    assert.equal(el('bgStatsOpponent').value, opponent);
    assert.equal(el('bgStatsPanel').hidden, false);
    assert.equal(el('bgTabStats').attributes['aria-selected'], 'true');
    assert(el('bgTabStats').focused);
    assert(el('bgStatsCaption').textContent.startsWith(`${player} mot ${opponent}`));
  }
});

test('switching views during a save preserves confirmation and sound without reopening the form', async t => {
  const { state, submit, el } = await setup(t);
  let release;
  state.holdSave = new Promise(resolve => { release = resolve; });
  await el('bgTabResult').fire('click');
  const pending = submit('Ola', 2);
  await tick();
  await el('bgTabStats').fire('click');
  release();
  await pending;
  await waitFor(() => state.started.length === 1);
  assert.equal(el('bgStatsPanel').hidden, false);
  assert.equal(el('bgResultPanel').hidden, true);
  assert.match(el('bgResultStatus').textContent, /^Lagret: Ola \+2 poeng mot Arnt\.\nRating:\nOla \+/);
  assert.equal(el('bgSoundControl').hidden, false);
  assert.equal(el('bgStatsRows').children[1].children[1].textContent, '1');
});
