'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Blob} = require('node:buffer');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

const bytes = readFileSync(join(__dirname, 'public/schattenseiten/licht.js'));
const moduleReady = import('data:text/javascript;base64,' + bytes.toString('base64'));
const projection = JSON.parse(readFileSync(join(__dirname, 'projection.json'), 'utf8'));
const {still, animation} = projection.works[0];
const negative = projection.works.find(w => w.cluster_negative).cluster_negative;
const settle = () => new Promise(resolve => setImmediate(resolve));

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return {promise, resolve, reject};
}

function view(art) {
  return {
    dataset: {art},
    getAttribute(name) { return this[name] ?? null; },
    toggleAttribute(name, on) { this[name] = on; },
  };
}

// Keep delivery by gallerySource separate from Image.decode(). Both may finish
// after cancellation, in any tier order. No global Blob or Image hooks are changed.
async function setup(keys = [still]) {
  const requests = [], created = [], revoked = [], live = new Map();
  const URL = {
    createObjectURL(blob) {
      const url = 'blob:mock/' + created.length;
      created.push(url);
      live.set(url, blob);
      return url;
    },
    revokeObjectURL(url) { revoked.push(url); live.delete(url); },
  };
  class Image {
    removeAttribute(name) { delete this[name]; }
    decode() {
      const request = requests.find(r => r.blob === live.get(this.src));
      request.url = this.src;
      return request.decode.promise;
    }
  }
  function source(key, size, signal) {
    const blob = new Blob([key, String(size)], {type: 'image/webp'});
    const delivery = deferred(), decode = deferred();
    requests.push({key, size, signal, blob, delivery, decode});
    return delivery.promise;
  }
  const {SchattenLicht} = await moduleReady;
  const makeLight = vm.runInNewContext('(' + SchattenLicht.toString() + ')', {Image, URL, AbortController});
  const light = makeLight({tiles: keys.map(key => ({key}))}, source);
  function bind(...views) {
    light.bind({querySelectorAll(selector) {
      assert.equal(selector, 'img[data-art]');
      return views;
    }});
  }
  const find = (key, size) => requests.filter(r => r.key === key && r.size === size).at(-1);
  async function deliver(request, outcome = 'ok') {
    if (outcome === 'network') request.delivery.reject(Error('transport failed'));
    else {
      request.delivery.resolve(request.blob);
      if (outcome === 'ok') request.decode.resolve();
      if (outcome === 'invalid') {
        await settle();
        request.decode.reject(Error('image decode failed'));
      }
    }
    await settle();
  }
  function released() {
    assert.equal(live.size, 0);
    assert.deepEqual([...revoked].sort(), [...created].sort(), 'each URL is revoked exactly once');
  }
  return {light, bind, requests, find, deliver, live, created, revoked, released};
}

test('only the 55 sheet sources are requested eagerly, once per tier, through the host', async () => {
  const keys = [...new Set(projection.works.flatMap(w => [w.still, w.cluster_positive]).filter(Boolean))];
  const h = await setup(keys);
  assert.equal(h.light.tiles.length, 55);
  assert.equal(h.requests.length, 110);
  for (const key of keys) {
    for (const size of [64, 512]) assert.ok(h.find(key, size));
  }
  h.bind(view(still), view(still));
  assert.equal(h.requests.length, 110);
  h.light.destroy();
  assert.ok(h.requests.every(r => r.signal.aborted));
  h.released();
});

test('one slot feeds repeated views and the space tile, replacing only the obsolete URL', async () => {
  const h = await setup(), first = view(still), copy = view(still);
  const low = h.find(still, 64), high = h.find(still, 512);
  const tile = h.light.tiles[0].img;
  h.bind(first, copy);
  await h.deliver(low);
  for (const img of [tile, first, copy]) assert.equal(img.src, low.url);
  assert.equal(first.dataset.size, '64');
  assert.equal(h.live.get(first.src), low.blob);
  const next = view(still);
  h.bind(copy, next);
  assert.equal(next.src, low.url);
  await h.deliver(high);
  assert.equal(first.src, low.url, 'a detached view no longer receives updates');
  for (const img of [tile, copy, next]) assert.equal(img.src, high.url);
  assert.equal(next.dataset.size, '512');
  assert.equal(h.live.get(next.src), high.blob);
  assert.deepEqual(h.revoked, [low.url]);
  h.bind();
  assert.ok(h.live.has(high.url), 'the sheet outlives its detail panel');
  assert.equal(h.requests.length, 2);
  h.light.destroy();
  assert.equal(tile.src, undefined);
  h.released();
});

for (const stage of ['transport', 'decode']) {
  test('a 64px image delayed during ' + stage + ' cannot overwrite a ready 512px image', async () => {
    const h = await setup(), img = view(still);
    const low = h.find(still, 64), high = h.find(still, 512);
    h.bind(img);
    if (stage === 'decode') await h.deliver(low, 'hold');
    await h.deliver(high);
    assert.equal(img.src, high.url);
    if (stage === 'decode') low.decode.resolve();
    else await h.deliver(low);
    await settle();
    assert.equal(img.src, high.url);
    assert.equal(img.dataset.size, '512');
    assert.equal(h.light.tiles[0].img.src, high.url);
    assert.deepEqual([...h.live.keys()], [high.url]);
    assert.equal(h.created.length, stage === 'decode' ? 2 : 1);
    h.light.destroy();
    h.released();
  });
}

for (const failure of ['network', 'invalid']) {
  test('512px ' + failure + ' failure keeps the readable preview through rebind', async () => {
    const h = await setup(), img = view(still), next = view(still);
    const low = h.find(still, 64);
    h.bind(img);
    await h.deliver(low);
    await h.deliver(h.find(still, 512), failure);
    h.bind(next);
    for (const v of [img, next]) {
      assert.equal(v.src, low.url);
      assert.equal(v.dataset.size, '64');
      assert.equal(v['data-missing'], false);
    }
    assert.equal(h.requests.length, 2);
    assert.deepEqual([...h.live.keys()], [low.url]);
    h.light.destroy();
    h.released();
  });
}

test('a failed preview is marked missing only after the large image also fails', async () => {
  const h = await setup(), img = view(still), later = view(still);
  h.bind(img);
  await h.deliver(h.find(still, 64), 'invalid');
  assert.equal(img['data-missing'], false);
  await h.deliver(h.find(still, 512), 'network');
  h.bind(later);
  for (const v of [img, later]) {
    assert.equal(v.src, undefined);
    assert.equal(v['data-missing'], true);
  }
  h.light.destroy();
  h.released();
});

test('rebinding one recording retains pending and decoded sources until it leaves the view', async () => {
  const h = await setup(), old = view(animation), current = view(animation), copy = view(animation);
  h.bind(old);
  const low = h.find(animation, 64), high = h.find(animation, 512);
  h.bind(view(still), current, copy);
  await h.deliver(low);
  assert.equal(old.src, undefined);
  assert.equal(current.src, low.url);
  assert.equal(copy.src, low.url);
  const next = view(animation);
  h.bind(next);
  await h.deliver(high);
  assert.equal(next.src, high.url);
  h.bind(view(animation));
  assert.equal(h.requests.filter(r => r.key === animation).length, 2);
  assert.ok(!high.signal.aborted);
  h.bind(view(still));
  assert.ok(low.signal.aborted && high.signal.aborted);
  assert.ok(!h.find(still, 512).signal.aborted);
  h.released();
  h.light.destroy();
});

test('an abandoned negative cannot update its replacement, even if its source resolves late', async () => {
  const h = await setup([]), img = view(negative), next = view(negative);
  h.bind(img);
  const old = [...h.requests];
  h.bind();
  assert.ok(old.every(r => r.signal.aborted));
  h.bind(next);
  const low = h.find(negative, 64);
  assert.ok(!low.signal.aborted);
  await h.deliver(low);
  for (const request of old) await h.deliver(request);
  assert.equal(img.src, undefined);
  assert.equal(next.src, low.url);
  assert.deepEqual(h.created, [low.url]);
  h.light.destroy();
  h.released();
});

test('destroy immediately releases the preview and an undecoded blob, late events stay inert', async () => {
  const h = await setup(), img = view(animation);
  h.bind(img);
  const high = h.find(animation, 512);
  await h.deliver(h.find(animation, 64));
  await h.deliver(high, 'hold');
  assert.equal(h.live.size, 2);
  const before = img.src;
  h.light.destroy();
  assert.ok(h.requests.every(r => r.signal.aborted));
  h.released();
  high.decode.resolve();
  await h.deliver(h.find(still, 512));
  h.bind(view(negative));
  h.light.destroy();
  assert.equal(h.requests.length, 4);
  assert.equal(h.created.length, 2);
  assert.equal(img.src, before);
  h.released();
});
