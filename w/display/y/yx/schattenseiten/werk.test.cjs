'use strict';
const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const P = require('./projection.json');

// This body has no package.json. Load the self-contained browser ES module
// without relying on the .js syntax detection added to later Node releases.
let SchattenWerk, m;
before(async () => {
  const source = fs.readFileSync(path.join(__dirname, 'public/schattenseiten/werk.js'));
  ({SchattenWerk} = await import('data:text/javascript;base64,' + source.toString('base64')));
  const field = fixture(P);
  m = SchattenWerk(P, {fieldProjection(p) { assert.equal(p, P); return field; }});
  assert.equal(m.field, field);
});

// Arbitrary distinct addresses in reverse order exercise the model independently
// of the Display renderer. The native integration test checks the actual geometry.
function fixture(p) {
  const points = p.works.map(work => ({id:'work:' + work.id, kind:'work', work}));
  for (const r of p.ranks) {
    r.clusters?.forEach((id, i) => points.push({id:'cluster:' + id, kind:'cluster', row:r.rows[i]}));
  }
  points.forEach((point, i) => {
    point.path = i.toString(4).padStart(3, '0').replace(/[0-3]/g, n => 'wxyz'[n]);
  });
  return {points:points.reverse()};
}

test('one projection, 49 source works and six shared arrangements', () => {
  assert.equal(m.P, P);
  assert.equal(m.works, P.works);
  assert.equal(m.ranks, P.ranks);
  assert.equal(m.tiles.length, 55);
  assert.equal(m.tiles.filter(t => t.kind === 'work').length, 49);
  assert.equal(m.cluster(1), undefined);
  for (const t of m.tiles) {
    assert.equal(t.col === 8, t.kind === 'cluster');
    assert.equal(m.route(m.target(t)).row, t.row);
    if (t.work) {
      assert.equal(t.work, P.works[(t.row - 1) * 7 + t.col - 1]);
      assert.equal(t.id, t.work.id);
      assert.equal(t.key, t.work.still);
    } else {
      assert.equal(t.id, 'cluster:' + m.cluster(t.row));
      assert.equal(t.key, m.siblings(t.row)[0].cluster_positive);
    }
  }
  for (const [rank, input, count] of [[1,0,7], [2,7,21], [3,28,21]]) {
    assert.equal(m.rank(rank), P.ranks[rank - 1]);
    assert.deepEqual(m.input(rank), P.works.slice(0, input));
    assert.deepEqual(m.group(rank), P.works.slice(input, input + count));
  }
});

test('source order, movement availability, siblings and return paths', () => {
  assert.equal(P.works.filter(w => w.animation).length, 33);
  for (const [i, w] of P.works.entries()) {
    const current = m.route(w.id);
    assert.equal(current.work, w);
    assert.equal(current.rank, w.rank);
    assert.equal(current.row, w.row);
    assert.equal(current.mode, 'bild');
    assert.equal(m.number(w.id), i + 1);
    assert.equal(m.step(current, 1), P.works[i + 1]?.id ?? null);
    assert.equal(m.step(current, -1), P.works[i - 1]?.id ?? null);
    assert.equal(m.siblings(w.row).length, 7);
    for (const sibling of m.siblings(w.row)) {
      assert.equal(sibling.cluster_positive, w.cluster_positive);
      assert.equal(sibling.cluster_negative, w.cluster_negative);
    }
    const row = m.route(m.back(current));
    assert.equal(row.row, w.row);
    assert.equal(m.back(row), w.rank === 1 ? 'blatt' : 'rang/' + w.rank);
    for (const mode of ['bewegung', 'vergleich']) {
      const view = m.route('#/' + w.id + '/' + mode);
      assert.equal(view.mode, w.animation ? mode : 'bild');
      if (w.animation) assert.equal(m.back(view), w.id);
    }
  }
});

test('ranks, rows and work modes stay independent at their boundaries', () => {
  for (const base of ['rang/', 'reihe/']) {
    assert.equal(m.step(m.route(base + 1), -1), null);
    assert.equal(m.step(m.route(m.step(m.route(base + 2), -1)), 1), base + 2);
  }
  assert.equal(m.step(m.route('rang/3'), 1), null);
  assert.equal(m.step(m.route('reihe/7'), 1), null);
  assert.equal(m.step(m.route('01007/bewegung'), 1), '02001/bewegung');
  assert.equal(m.step(m.route('02021/vergleich'), 1), '03001/vergleich');
  assert.equal(m.step(m.route('03005/vergleich'), 1), '03006');
  assert.equal(m.step(m.route('03006'), -1), '03005');
  assert.equal(m.back(m.route('reihe/3/negativ')), 'reihe/3');
  assert.equal(m.step(m.route('reihe/3/negativ'), 1), 'reihe/4/negativ');
  assert.equal(m.step(m.route('reihe/5/positiv'), -1), 'reihe/4/positiv');
  assert.equal(m.step(m.route('reihe/2/positiv'), -1), 'reihe/1');
  assert.equal(m.route('reihe/1/negativ').mode, 'paar');
  assert.equal(m.back(m.route('reihe/1'), 'raum'), 'raum');
  assert.equal(m.back(m.route('rang/3'), 'raum'), 'raum');
  assert.equal(m.back(m.route('raum')), 'blatt');
  assert.equal(m.back(m.route('blatt')), null);
  for (const value of ['<svg>', 'rang/2e0', 'reihe/0x2', 'reihe/8', '__proto__', '30035', '0100', 1001]) {
    assert.equal(m.route(value).page, 'home');
  }
});

test('both declared variants of every admitted medium, no original fallback', () => {
  for (const size of [64, 512]) {
    const variants = Object.entries(P.media_variants[size]);
    assert.equal(variants.length, 94);
    for (const [key, file] of variants) assert.equal(m.file(key, size), P.fat + file);
  }
  assert.equal(m.file(P.works[0].still), m.file(P.works[0].still, 512));
  for (const key of ['../foo', 'https://invalid', 'still/10000.webp', 'animation/03006.webp', 'constructor']) {
    assert.throws(() => m.file(key), /Medium/);
  }
  for (const size of [1024, '512', null]) assert.throws(() => m.file(P.works[0].still, size), /Medium/);
});

test('rejects malformed or repeated IDs, mismatched media, untrusted paths and missing variants', () => {
  for (const mutate of [
    p => {p.works[1].id = p.works[0].id;},
    p => {p.works[1].id = '1/002';},
    p => {p.works[1].id = 1002;},
    p => {p.works[0].still = p.works[1].still;},
    p => {p.works[7].cluster_negative = p.works[14].cluster_negative;},
    p => {p.fat = 'https://example.org/../';},
    p => {p.fat = 'javascript:alert(1)';},
    p => {delete p.media_variants[64][p.works[0].still];},
    p => {p.media_variants[512][p.works[0].animation] = p.works[0].animation;},
    p => {p.media_variants[64][p.works[7].cluster_negative] = 'sizes/64/../original.webp';}
  ]) {
    const p = structuredClone(P);
    mutate(p);
    assert.throws(() => SchattenWerk(p, {fieldProjection:fixture}), /Schattenseiten/);
  }
});

test('rejects missing, duplicate or misidentified field points', () => {
  for (const mutate of [
    points => points.pop(),
    points => {points[0].path = points[1].path;},
    points => {points[0].path = '???';},
    points => {points[0].id = 'cluster:1';},
    points => {points[6].work = {...points[6].work};}
  ]) {
    const field = fixture(P);
    mutate(field.points);
    assert.throws(() => SchattenWerk(P, {fieldProjection:() => field}), /Blatt|Geometrie/);
  }
});

const {SSS_NAVIGATION, SSS_HANDOFF} = process.env;
test('native addresses place all 55 occupied slots below the free first row', {
  skip: !SSS_NAVIGATION && !SSS_HANDOFF && 'supply SSS_NAVIGATION and SSS_HANDOFF for the Display integration'
}, () => {
  assert.ok(SSS_NAVIGATION && SSS_HANDOFF, 'both Display capabilities are required');
  const nav = require(path.resolve(SSS_NAVIGATION));
  const modules = new Map();
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'render.js'), 'utf8'), {
    SSSDisplayNavigation:nav, SSSRepresentationHandoff:require(path.resolve(SSS_HANDOFF)),
    SSSInterlocutorModules:modules, addEventListener() {}
  });
  const owner = modules.get('organism:schattenseiten');
  const model = SchattenWerk(P, owner);
  assert.equal(model.field, owner.fieldProjection(P));
  for (const t of model.tiles) {
    const tet = nav.cellTet(t.path);
    const center = k => tet.reduce((sum, point) => sum + point[k], 0) / 4;
    assert.ok(Math.abs(center(0) * Math.sqrt(3) - (t.col - 4.5) / 4) < 1e-10);
    assert.ok(Math.abs(center(1) * Math.sqrt(3) - (3.5 - t.row) / 4) < 1e-10);
  }
});

test('the book opens on a real projection and returns to that row',()=>{
  assert.equal(m.back(m.route('heft'),'raum'),'raum');
  assert.equal(m.route('heft/1').projection,null);
  assert.equal(m.route('heft/8').projection,null);
  for(let row=2;row<=7;row++){
    const state=m.route('heft/'+row);
    assert.equal(state.projection,row);
    assert.equal(m.back(state),'reihe/'+row);
  }
});
