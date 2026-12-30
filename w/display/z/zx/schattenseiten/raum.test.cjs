'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Owner integration lends the two Display capabilities, also when relocated.
const handoff = require(path.resolve(process.env.SSS_HANDOFF || process.argv[2]));
const navigation = require(path.resolve(process.env.SSS_NAVIGATION || process.argv[3]));
const source = readFileSync(path.join(__dirname, 'public/schattenseiten/raum.js'));
const manifest = JSON.parse(readFileSync(path.join(__dirname, 'site.json')));
const projection = JSON.parse(readFileSync(path.join(__dirname, manifest.projection)));
const renderer = readFileSync(path.join(__dirname, manifest.renderer), 'utf8');
const previous = globalThis.SSSDisplayNavigation;
let SchattenRaum;
test.before(async () => {
  // Browser .js, no package.json. Load the original bytes as ESM on Node 20+.
  ({ SchattenRaum } = await import('data:text/javascript;base64,' + source.toString('base64')));
  assert.equal(typeof SchattenRaum, 'function');
  assert.equal(globalThis.SchattenRaum, undefined, 'module leaked a global');
  globalThis.SSSDisplayNavigation = navigation;
});
test.after(() => {
  if (previous === undefined) delete globalThis.SSSDisplayNavigation;
  else globalThis.SSSDisplayNavigation = previous;
});

function occupiedSlots() {
  const modules = new Map(), ctx = {
    SSSInterlocutorModules: modules, SSSRepresentationHandoff: handoff,
    SSSDisplayNavigation: navigation, addEventListener() {}
  };
  vm.runInNewContext(renderer, ctx, { filename: manifest.renderer });
  const { points } = modules.get(manifest.id).fieldProjection(projection);
  const columns = new Map();
  return Array.from(points, ({ path, kind, work, row = work?.row, id }) => {
    const col = work ? (columns.get(row) || 0) + 1 : 8;
    if (work) columns.set(row, col);
    return { id: work?.id ?? id, row, col, path, kind,
      img: Object.assign(new EventTarget(), { complete: true,
        naturalWidth: kind === 'cluster' ? 341 : 512, naturalHeight: 512 }) };
  }).sort((a,b) => a.row - b.row || a.col - b.col);
}

// Drive a fresh canvas and event loop for each test.
function fixture(reduced = false) {
  const events = new EventTarget(), frames = new Map(), picks = [];
  let time = 0, sequence = 0, over = null, captured = null, observer;
  const viewport = {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    requestAnimationFrame(fn) { frames.set(sequence, fn); return sequence++; },
    cancelAnimationFrame(id) { frames.delete(id); },
    ResizeObserver: class {
      constructor(fn) { observer = fn; }
      observe() {}
      disconnect() { observer = null; }
    },
    matchMedia: () => ({ matches: reduced }), devicePixelRatio: 2
  };
  const tiles = occupiedSlots();
  const drawings = [], rect = { left: 17, top: 31, width: 720, height: 600 };
  const ctx = {
    clearRect() { drawings.length = 0; }, setTransform() {}, save() {}, restore() {},
    beginPath() { this.points = []; }, moveTo(x, y) { this.points.push([x, y]); },
    lineTo(x, y) { this.points.push([x, y]); }, closePath() {}, clip() {},
    stroke() { if (drawings.at(-1)?.points === this.points) drawings.at(-1).stroke = this.strokeStyle; },
    transform(...matrix) { this.matrix = matrix; },
    drawImage(img, x, y, w, h) {
      drawings.push({ tile: tiles.find(t => t.img === img), points: this.points, matrix: this.matrix, x, y, w, h });
    },
    fill() { if (drawings.at(-1)?.points === this.points) drawings.at(-1).alpha = this.globalAlpha; }
  };
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: { defaultView: viewport },
    style: { cursor: '', touchAction: '' }, getContext: () => ctx, getBoundingClientRect: () => rect,
    getAttribute: () => null, removeAttribute() {}, focus() {}, matches: () => true,
    setPointerCapture(id) { captured = id; }, hasPointerCapture(id) { return captured === id; },
    releasePointerCapture() { captured = null; }
  });
  const mount = (pose, options = {}) => SchattenRaum(canvas, tiles, {
    pose, onSelect: tile => picks.push(tile), onHover: t => over = t, ...options
  });
  const api = mount();
  function next(ms = 16) {
    assert.equal(frames.size, 1, 'coalesce frame requests');
    const [[id, fn]] = frames;
    frames.delete(id); fn(time += ms);
  }
  function flush() {
    let n = 0;
    while (frames.size) {
      assert.ok(++n < 120, 'animation should stop at rest');
      next();
    }
    return n;
  }
  function point(type, x, y, pointerType = 'mouse') {
    canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, button: 0,
      pointerType, clientX: x + rect.left, clientY: y + rect.top }));
  }
  function key(key) {
    const e = Object.assign(new Event('keydown', { cancelable: true }), { key });
    canvas.dispatchEvent(e);
    return e.defaultPrevented;
  }
  flush();
  return { api, tiles, drawings, picks, rect, canvas, flush, next, point, key, mount,
    cell: navigation.cellTet,
    hover: () => over, observer: () => observer, captured: () => captured };
}

test('all 55 occupied leaves use their image, triangular UVs and precise frontmost hits', () => {
  const f = fixture();
  assert.equal(new Set(f.drawings.map(d => d.tile)).size, 55);
  assert.equal(f.drawings.length, 110);
  assert.equal(f.canvas.width, 1440);
  for (const { matrix: [a,b,c,d,e,g], x, y, w, h, points } of f.drawings) {
    assert.equal(w, 1); assert.equal(h, 1);
    const target = [[0,0], [1 + 2*x,0], [0,1 + 2*y]];
    target.forEach(([u,v], i) => {
      const [px, py] = points[i];
      assert.ok(Math.hypot(a*u+c*v+e-px, b*u+d*v+g-py) < 1e-8);
      assert.ok(px > 0 && py > 0 && px < f.rect.width && py < f.rect.height);
    });
  }
  // Independent depth from the four source corners, reconstructed from the
  // image UVs and the starting yaw/pitch. Roll has no effect on camera depth.
  const yaw = -21*Math.PI/180, pitch = -15*Math.PI/180;
  for (const face of f.drawings) {
    const z = f.cell(face.tile.path).map(([x,y,z]) =>
      Math.cos(pitch) * (z*Math.cos(yaw) - x*Math.sin(yaw)) + y*Math.sin(pitch));
    const center = z.reduce((s,n) => s + n/4, 0);
    const corner = (u, v) => [[2,0],[1,3]][v][u];
    const u = Math.abs(face.x), v = Math.abs(face.y);
    face.depth = [corner(u,v), corner(1-u,v), corner(u,1-v)].map(i => center + .94*(z[i]-center));
  }
  let overlaps = 0, gaps = 0;
  for (let x = 6; x < f.rect.width; x += 23) for (let y = 9; y < f.rect.height; y += 21) {
    const hits = [];
    for (const { tile, matrix: [a,b,c,d,e,g], x: ox, y: oy, depth } of f.drawings) {
      const u = ((x-e)*d - (y-g)*c) / (a*d-b*c) * (1+2*ox);
      const v = ((y-g)*a - (x-e)*b) / (a*d-b*c) * (1+2*oy);
      if (u >= 0 && v >= 0 && u + v <= 1)
        hits.push({ tile, z: (1-u-v)*depth[0] + u*depth[1] + v*depth[2] });
    }
    hits.sort((a,b) => a.z-b.z);
    if (hits.length > 1) overlaps++;
    if (!hits.length) gaps++;
    f.point('pointermove', x, y);
    assert.equal(f.hover(), hits.at(-1)?.tile ?? null);
  }
  assert.ok(overlaps > 5 && gaps > 5);
  f.api.destroy();
});

test('touch tap, drag, keyboard, reset and row emphasis', () => {
  const f = fixture(), geometry = () => f.drawings.map(d => d.points);
  const start = geometry();
  const { tile, points } = f.drawings.at(-1);
  const [x,y] = [0,1].map(i => points.reduce((s,p) => s + p[i]/3, 0));
  f.point('pointerdown', x, y, 'touch'); f.point('pointerup', x, y, 'touch');
  assert.deepEqual(f.picks, [tile]);
  assert.equal(f.hover(), null);
  f.point('pointerdown', x, y); f.point('pointermove', x+130, y-60); f.point('pointerup', x+130, y-60);
  assert.ok(f.flush() > 1);
  assert.notDeepEqual(geometry(), start);
  assert.deepEqual(f.picks, [tile]);
  f.point('pointerleave', 0, 0); f.api.reset(); f.flush();
  assert.deepEqual(geometry(), start);
  f.api.highlight(2); f.flush();
  assert.ok(f.drawings.every(d => d.tile.row === 2 ? d.alpha < .75 : d.alpha >= .75));
  f.api.highlight(2); assert.equal(f.flush(), 0);
  const rows = [2,3,4];
  f.api.highlight(rows); rows.pop(); f.flush();
  assert.ok(f.drawings.every(d => [2,3,4].includes(d.tile.row) ? d.alpha < .75 : d.alpha >= .75));
  f.api.highlight([4,3,2,2]); assert.equal(f.flush(), 0);
  f.api.highlight(null);
  assert.ok(f.key('ArrowRight')); f.flush();
  assert.notDeepEqual(geometry(), start);
  assert.ok(f.hover()); f.key('Enter'); assert.equal(f.picks.at(-1), f.hover());
  assert.ok(f.drawings.filter(d => d.tile === f.hover()).every(d => d.stroke === '#f1bf77'));
  f.key('Home'); f.flush(); assert.deepEqual(geometry(), start);
  assert.equal(f.key('Tab'), false);
  f.api.destroy();
});

test('reduced motion, resize, late image load and disposal during drag', () => {
  const f = fixture(true);
  f.key('q'); assert.equal(f.flush(), 1);
  f.rect.width = 0; f.observer()(); assert.equal(f.hover(), null);
  f.rect.width = 380; f.observer()(); f.flush(); assert.equal(f.canvas.width, 760);
  const img = f.tiles[0].img;
  img.complete = false; img.dispatchEvent(new Event('error')); f.flush();
  assert.ok(!f.drawings.some(d => d.tile.img === img));
  img.complete = true; img.dispatchEvent(new Event('load')); f.flush();
  assert.ok(f.drawings.some(d => d.tile.img === img));
  f.point('pointerdown', 80, 90); f.point('pointermove', 120, 110);
  f.api.destroy(); f.api.destroy();
  assert.equal(f.captured(), null); assert.equal(f.observer(), null);
  assert.equal(f.canvas.style.touchAction, ''); assert.equal(f.hover(), null);
  img.dispatchEvent(new Event('load')); f.point('pointermove', 90, 150);
  assert.equal(f.key('Home'), false); assert.equal(f.flush(), 0);
  const again = f.mount(); f.flush();
  assert.equal(f.drawings.length, 110);
  f.key('Enter'); assert.equal(f.picks.length, 1);
  again.destroy(); assert.equal(f.flush(), 0);
});

test('returning from a work restores a copy of the displayed pose and Home stays canonical', () => {
  const f = fixture();
  const geometry = () => f.drawings.map(d => d.points);
  const home = geometry();
  f.key('ArrowRight'); f.key('q'); f.flush();
  const before = geometry(), saved = f.api.getPose();
  assert.notDeepEqual(home, before);
  // A queued turn has not yet been displayed when the visitor opens the work.
  f.key('ArrowDown'); f.key('Enter');
  assert.equal(f.picks.length, 1);
  const snapshot = f.api.getPose();
  assert.deepEqual(snapshot, saved);
  saved.fill(0);
  assert.deepEqual(f.api.getPose(), snapshot);
  f.api.destroy();
  const again = f.mount(snapshot);
  snapshot.fill(0);
  assert.equal(f.flush(), 1);
  assert.deepEqual(geometry(), before);
  again.reset(); f.flush();
  assert.deepEqual(geometry(), home);
  again.destroy();
  for (const invalid of [null, [1,2], [0,0,0,0], [1,0,Infinity,0]]) {
    const fallback = f.mount(invalid); f.flush();
    assert.deepEqual(geometry(), home);
    fallback.destroy();
  }
});

function assertSheet(f, view) {
  assert.deepEqual(Array.from(view.getPose()), [1,0,0,0]);
  assert.equal(f.drawings.length, 55, 'one unsplit photograph per occupied slot');
  const cell = f.rect.width / 8;
  for (const { tile, x, y, w, h, stroke, alpha } of f.drawings) {
    assert.ok(Math.abs((tile.col - .5) * cell - x - w/2) < 1e-8, tile.id);
    assert.ok(Math.abs((tile.row + .5) * cell - y - h/2) < 1e-8, tile.id);
    assert.ok(Math.abs(w - cell*.94*tile.img.naturalWidth/tile.img.naturalHeight) < 1e-8);
    assert.ok(Math.abs(h - cell*.94) < 1e-8);
    assert.equal(stroke, undefined); assert.equal(alpha, undefined);
  }
}

test('flat 8×8 sheet and tilted room share a continuous camera in both directions', () => {
  const f = fixture();
  f.api.destroy();
  f.rect.width = f.rect.height = 612.5;
  const pose = [-.1, .3, -.2, Math.sqrt(.86)];
  const baseline = f.mount(pose, { sheetCanvas: true });
  assert.equal(f.flush(), 1);
  const expected = f.drawings.map(d => d.points);
  baseline.destroy();
  const view = f.mount(pose, { fromSheet: true, sheetCanvas: true });
  f.next();
  assertSheet(f, view);
  for (let i = 0; i < 10; i++) {
    f.next(65);
    assert.ok(Math.abs(Math.hypot(...view.getPose()) - 1) < 1e-10);
    for (const { points } of f.drawings) for (const [x,y] of points) {
      assert.ok(x > 0 && x < f.rect.width && y > f.rect.height/8 && y < f.rect.height);
    }
  }
  assert.equal(f.flush(), 0);
  assert.deepEqual(f.drawings.map(d => d.points), expected);
  assert.deepEqual(Array.from(view.getPose()), pose);
  let callbacks = 0;
  view.toSheet(() => { callbacks++; assertSheet(f, view); });
  view.toSheet(() => assert.fail('duplicate close'));
  f.next();
  assert.deepEqual(f.drawings.map(d => d.points), expected);
  f.next(275);
  assert.equal(callbacks, 0);
  f.point('pointerdown', 320, 320); f.point('pointerup', 320, 320);
  f.key('Enter'); f.key('q'); view.reset(); view.highlight(3);
  assert.equal(f.captured(), null); assert.equal(f.picks.length, 0);
  f.rect.width = f.rect.height = 388; f.observer()();
  f.next(275);
  assert.equal(callbacks, 1);
  assert.equal(f.flush(), 0);
  f.observer()(); f.flush();
  assert.equal(callbacks, 1);
  view.destroy();
});

test('a tap and drag can take over mid-turn; destroying the return cancels completion', () => {
  const f = fixture();
  f.api.destroy(); f.rect.width = f.rect.height;
  const view = f.mount(null, { fromSheet: true });
  f.next(); f.next(240);
  const { tile, points } = f.drawings.at(-1);
  const [x,y] = [0,1].map(i => points.reduce((s,p) => s + p[i]/3, 0));
  const atTap = view.getPose();
  f.point('pointerdown', x, y, 'touch'); f.next(50); f.point('pointerup', x, y, 'touch');
  assert.deepEqual(f.picks, [tile]);
  assert.deepEqual(view.getPose(), atTap);
  view.destroy();
  const second = f.mount(null, { fromSheet: true });
  f.next(); f.next(280);
  const before = second.getPose();
  f.point('pointerdown', x, y); f.point('pointermove', x-60, y+75);
  f.next(20);
  assert.notDeepEqual(second.getPose(), before);
  second.toSheet(() => assert.fail('disposed while returning'));
  assert.equal(f.captured(), null);
  f.next(); f.next(150); second.destroy();
  assert.equal(f.flush(), 0);
  assert.deepEqual(f.picks, [tile]);
});

test('reduced motion goes straight to the room and completes the return synchronously', () => {
  const f = fixture(true);
  f.api.destroy(); f.rect.width = f.rect.height;
  const view = f.mount(null, { fromSheet: true });
  assert.equal(f.flush(), 1);
  assert.equal(f.drawings.length, 110);
  let callbacks = 0;
  view.toSheet(() => { callbacks++; assertSheet(f, view); view.destroy(); });
  assert.equal(callbacks, 1);
  assert.equal(f.flush(), 0);
});

test('hide releases a drag and image batches repaint once on return', () => {
  const f = fixture(true);
  f.point('pointerdown', 80, 90, 'touch');
  f.point('pointermove', 100, 120, 'touch');
  assert.equal(f.captured(), 1);
  f.rect.height = 0;
  f.observer()();
  assert.equal(f.captured(), null);
  f.point('pointerup', 100, 120, 'touch');
  assert.equal(f.picks.length, 0);
  f.flush();
  f.rect.height = 500;
  f.observer()();
  for (const tile of f.tiles) tile.img.dispatchEvent(new Event('load'));
  assert.equal(f.flush(), 1);
  assert.equal(new Set(f.drawings.map(face => face.tile)).size, 55);
  f.point('pointerdown', 80, 90, 'touch');
  f.point('pointercancel', 80, 90, 'touch');
  assert.equal(f.captured(), null);
  assert.equal(f.picks.length, 0);
  const staleObserver = f.observer();
  f.api.destroy();
  staleObserver();
  for (const tile of f.tiles) tile.img.dispatchEvent(new Event('load'));
  assert.equal(f.flush(), 0);
});
