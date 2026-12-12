'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

// Load as an ES module even on Node versions which treat standalone .js as CommonJS.
const source = readFileSync(join(__dirname, 'public/schattenseiten/film.js'));
const moduleReady = import('data:text/javascript;base64,' + source.toString('base64'));
const blob = size => 'blob:https://example.invalid/animation-' + size;
const key = 'animation/01001.webp';
const words = {play: 'Fortsetzen', pause: 'Anhalten', frame: 'Einzelbild'};
const settle = () => new Promise(resolve => setImmediate(resolve));
const emit = (target, type) => target.dispatchEvent(new Event(type));

function panel(size) {
  const element = () => Object.assign(new EventTarget(), {
    classes: new Set(), attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; },
    style: {setProperty(name, value) { this[name] = value; }},
  });
  const photo = Object.assign(element(), {
    src: blob(size), dataset: {size, art: key}, complete: true, naturalWidth: +size,
  });
  const control = element(), range = element(), label = element(), parentElement = element();
  control.classList = {toggle(name, on) {
    if (on) control.classes.add(name); else control.classes.delete(name);
  }};
  parentElement.classList = {add: name => parentElement.classes.add(name), remove: name => parentElement.classes.delete(name)};
  const track = {hidden: true, parentElement,
    querySelector: name => ({button: control, input: range, output: label})[name]};
  const draws = [];
  const canvas = {hidden: true, getContext: () => ({
    clearRect() {}, drawImage(image) { draws.push(image.index); },
  })};
  const root = {querySelector: name => ({
    '.film-frame': canvas, '.film': track, 'img[data-art^="animation/"]': photo,
  })[name]};
  return {root, photo, control, range, label, track, canvas, draws};
}

// Neither the VM's fetch nor its clock reaches the host network or real timers.
async function setup({support = true, count = 32, block, invalid, duration = () => 71000} = {}) {
  const document = Object.assign(new EventTarget(), {hidden: false});
  const frames = [], decoders = [], requests = [], timers = new Map();
  let now = 0, serial = 0, resume, rejectDecode;
  class ImageDecoder {
    constructor() {
      this.tracks = {ready: Promise.resolve(), selectedTrack: {frameCount: count}};
      this.closes = 0;
      decoders.push(this);
    }
    close() { this.closed = true; this.closes++; }
    async decode({frameIndex: index}) {
      if (index === block) await new Promise((resolve, reject) => {
        resume = resolve;
        rejectDecode = reject;
      });
      const image = {index, displayWidth: index === invalid ? 64 : 512, displayHeight: 512,
        duration: duration(index), closes: 0, close() { this.closes++; }};
      frames.push(image);
      return {image};
    }
  }
  const {SchattenFilm} = await moduleReady;
  const makeFilm = vm.runInNewContext('(' + SchattenFilm.toString() + ')', {
    document, AbortController,
    ImageDecoder: support ? ImageDecoder : undefined,
    async fetch(url, options) {
      requests.push({url, ...options});
      return {ok: true, arrayBuffer: async () => new ArrayBuffer(1)};
    },
    performance: {now: () => now},
    setTimeout(fn, delay) { timers.set(++serial, {fn, due: now + delay}); return serial; },
    clearTimeout(id) { timers.delete(id); },
  });
  const film = makeFilm(key);
  function attach(size = '512', text = words) {
    const view = panel(size), events = new AbortController();
    film.attach(view.root, text, events.signal);
    return {...view, detach: () => events.abort()};
  }
  function tick(late = 0) {
    assert.equal(timers.size, 1, 'a playing film has exactly one timer');
    const [id, {fn, due}] = timers.entries().next().value;
    timers.delete(id);
    const delay = due - now;
    now = due + late;
    fn();
    return delay;
  }
  return {film, attach, tick, timers, document, frames, requests, decoders,
    unblock: () => resume(), reject: () => rejectDecode(new DOMException('aborted', 'AbortError'))};
}

function fallback(view) {
  assert.notEqual(view.photo.style.visibility, 'hidden');
  assert.equal(view.track.hidden, true);
  assert.equal(view.canvas.hidden, true);
  assert.deepEqual(view.draws, []);
}

test('waits for the 512px source, then follows frame durations, late ticks and visibility', async () => {
  const h = await setup({duration: index => index === 0 ? 45000 : 71000});
  const v = h.attach('64');
  await settle();
  fallback(v);
  assert.equal(h.requests.length, 0);
  v.photo.dataset.size = '512';
  v.photo.naturalWidth = 512;
  v.photo.src = blob(512);
  emit(v.photo, 'load');
  emit(v.photo, 'load');
  await settle();
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].url, blob(512));
  assert.equal(h.frames.length, 32);
  assert.equal(h.decoders[0].closes, 1);
  assert.equal(v.canvas.width, 512);
  assert.equal(v.canvas.height, 512);
  assert.equal(v.canvas.hidden || v.track.hidden, false);
  assert.equal(v.photo.style.visibility, 'hidden');
  assert.equal(v.label.textContent, '01 / 32');
  assert.equal(h.tick(), 45);
  assert.equal(h.tick(80), 71);
  assert.deepEqual(v.draws, [0, 1, 3]);
  assert.equal(h.tick(), 62, 'the next tick compensates for the 9ms overshoot');
  h.document.hidden = true;
  emit(h.document, 'visibilitychange');
  assert.equal(h.timers.size, 0);
  h.document.hidden = false;
  emit(h.document, 'visibilitychange');
  assert.equal(h.tick(), 71);
  h.film.destroy();
});

test('pause, scrub and language rebind preserve the frame and paused state, then wrap to 1', async () => {
  const h = await setup(), v = h.attach();
  await settle();
  h.tick();
  emit(v.control, 'click');
  assert.ok(v.control.classes.has('paused'));
  assert.equal(v.control.attrs['aria-label'], words.play);
  assert.equal(h.timers.size, 0);
  emit(v.control, 'click');
  assert.equal(h.timers.size, 1);
  v.range.value = '18';
  emit(v.range, 'input');
  assert.equal(h.timers.size, 0, 'scrubbing pauses a running film');
  assert.equal(v.draws.at(-1), 17);
  assert.equal(v.range.attrs['aria-valuetext'], 'Einzelbild 18 / 32');
  v.detach();
  const next = h.attach('512', {play: 'Resume', pause: 'Pause', frame: 'Frame'});
  emit(v.control, 'click');
  assert.equal(h.timers.size, 0);
  assert.deepEqual(next.draws, [17]);
  assert.equal(next.control.title, 'Resume');
  assert.equal(next.range.attrs['aria-valuetext'], 'Frame 18 / 32');
  assert.equal(h.requests.length, 1);
  next.range.value = '32';
  emit(next.range, 'input');
  assert.equal(next.range.style['--played'], '100%');
  emit(next.control, 'click');
  assert.equal(next.control.title, 'Pause');
  h.tick();
  assert.equal(next.range.value, '1');
  assert.equal(next.range.style['--played'], '0%');
  next.detach();
  assert.equal(h.timers.size, 0);
  h.film.destroy();
  h.film.destroy();
  assert.ok(h.frames.every(f => f.closes === 1));
  assert.equal(h.decoders[0].closes, 1);
});

test('one complete 32-frame loop at 71ms per frame lasts 2272ms', async () => {
  const h = await setup(), v = h.attach();
  await settle();
  let elapsed = 0;
  for (let i = 0; i < 32; i++) elapsed += h.tick();
  assert.equal(elapsed, 2272);
  assert.deepEqual(v.draws, Array.from({length: 33}, (_, i) => i % 32));
  h.film.destroy();
  assert.equal(h.timers.size, 0);
});

test('a pending decode survives a view change and only reveals the new panel', async () => {
  const h = await setup({block: 5}), old = h.attach();
  await settle();
  assert.equal(h.frames.length, 5);
  old.detach();
  const next = h.attach();
  h.unblock();
  await settle();
  fallback(old);
  assert.deepEqual(next.draws, [0]);
  assert.equal(h.requests.length, 1);
  assert.equal(h.decoders.length, 1);
  assert.equal(h.frames.length, 32);
  h.film.destroy();
  assert.equal(h.timers.size, 0);
});

test('destroy aborts pending decode and closes both acquired and late frames exactly once', async () => {
  const h = await setup({block: 4}), v = h.attach();
  await settle();
  assert.equal(h.frames.length, 4);
  h.film.destroy();
  assert.equal(h.requests[0].signal.aborted, true);
  assert.equal(h.decoders[0].closes, 1);
  assert.ok(h.frames.every(f => f.closes === 1));
  h.unblock();
  await settle();
  h.film.destroy();
  assert.equal(h.frames.length, 5);
  assert.ok(h.frames.every(f => f.closes === 1));
  assert.equal(h.timers.size, 0);
  fallback(v);
});

test('an AbortError from decoder shutdown does not double-close earlier frames', async () => {
  const h = await setup({block: 2}), v = h.attach();
  await settle();
  h.film.destroy();
  h.reject();
  await settle();
  fallback(v);
  assert.equal(h.frames.length, 2);
  assert.ok(h.frames.every(f => f.closes === 1));
  assert.equal(h.decoders[0].closes, 1);
  assert.equal(h.timers.size, 0);
});

test('without ImageDecoder the original WebP remains visible without extra fetches', async () => {
  const h = await setup({support: false}), v = h.attach();
  emit(v.photo, 'load');
  await settle();
  fallback(v);
  assert.equal(h.requests.length, 0);
  assert.equal(h.timers.size, 0);
  h.film.destroy();
});

for (const [options, expected] of [[{count: 31}, 0], [{invalid: 3}, 4], [{duration: () => 0}, 1]]) {
  test(`bad metadata falls back and releases ${expected} decoded frames`, async () => {
    const h = await setup(options), v = h.attach();
    await settle();
    fallback(v);
    assert.equal(h.frames.length, expected);
    assert.ok(h.frames.every(f => f.closes === 1));
    assert.equal(h.decoders[0].closes, 1);
    assert.equal(h.timers.size, 0);
    h.film.destroy();
  });
}

test('a remounted film can restore a matching position before decoding', async () => {
  const first = await setup(), v = first.attach();
  await settle();
  v.range.value = '21';
  emit(v.range, 'input');
  const saved = first.film.getPosition();
  assert.deepEqual({...saved}, {key, frame: 21, playing: false});
  first.film.destroy();
  assert.equal(first.film.restore(saved), false);
  const h = await setup();
  assert.equal(h.film.restore(saved), true);
  const current = h.attach();
  await settle();
  assert.deepEqual(current.draws, [20]);
  assert.equal(current.control.title, words.play);
  assert.equal(h.timers.size, 0);
  for (const patch of [{key: 'animation/99999.webp'}, {frame: 0}, {frame: 33},
                       {frame: 1.5}, {playing: 'true'}]) {
    assert.equal(h.film.restore({...saved, ...patch}), false);
  }
  assert.deepEqual({...h.film.getPosition()}, {...saved});
  assert.equal(h.film.restore({key, frame: 7, playing: true}), true);
  assert.equal(h.tick(), 71);
  assert.equal(current.range.value, '8');
  h.film.destroy();
});

test('replacing a panel retires its events even if the old signal aborts afterwards', async () => {
  const h = await setup(), old = h.attach();
  await settle();
  h.tick();
  const next = h.attach();
  old.detach();
  emit(old.control, 'click');
  assert.equal(old.canvas.hidden, true);
  assert.equal(old.track.hidden, true);
  assert.notEqual(old.photo.style.visibility, 'hidden');
  assert.deepEqual(next.draws, [1]);
  h.tick();
  assert.deepEqual(next.draws, [1, 2]);
  h.film.destroy();
  emit(next.control, 'click');
  emit(h.document, 'visibilitychange');
  assert.equal(h.timers.size, 0);
  assert.equal(next.canvas.hidden, true);
  assert.notEqual(next.photo.style.visibility, 'hidden');
  assert.ok(h.frames.every(f => f.closes === 1));
  assert.equal(h.attach().track.hidden, true);
});

test('does not request a remote URL, a different work or a stale 64px image', async () => {
  const h = await setup();
  for (const patch of [{src: 'https://example.invalid/unadmitted.webp'},
                       {dataset: {size: '512', art: 'animation/99999.webp'}},
                       {naturalWidth: 64}]) {
    const v = panel('512');
    Object.assign(v.photo, patch);
    h.film.attach(v.root, words, new AbortController().signal);
    await settle();
    fallback(v);
  }
  assert.equal(h.requests.length, 0);
  h.film.destroy();
});

test('a failed canvas draw restores native playback and retires the decoded frames', async () => {
  const h = await setup(), v = panel('512');
  const ctx = v.canvas.getContext('2d');
  v.canvas.getContext = () => ctx;
  h.film.attach(v.root, words, new AbortController().signal);
  await settle();
  assert.equal(v.photo.style.visibility, 'hidden');
  ctx.drawImage = () => { throw Error('canvas unavailable'); };
  h.tick();
  assert.notEqual(v.photo.style.visibility, 'hidden');
  assert.equal(v.track.hidden, true);
  assert.equal(v.canvas.hidden, true);
  assert.ok(!v.track.parentElement.classes.has('can-seek'));
  assert.equal(h.timers.size, 0);
  assert.equal(h.frames.length, 32);
  assert.ok(h.frames.every(f => f.closes === 1));
  h.film.destroy();
  assert.ok(h.frames.every(f => f.closes === 1));
});
