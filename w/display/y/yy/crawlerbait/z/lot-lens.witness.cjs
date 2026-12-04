'use strict';
// Run with Node and an empty output directory. This publication experiment emits
// static, historical place samples for a browser witness. No raw encounters travel.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const [, , out, navigationPath, at, requestedAddress = ''] = process.argv;
if (!out || !navigationPath) throw Error('Pass output directory and Display navigation module');
const navigation = require(path.resolve(navigationPath));
const { GENES } = navigation;
fs.mkdirSync(out, { recursive: true });
if (fs.readdirSync(out).length) throw Error('Output directory must be empty');
const sourceBytes = fs.readFileSync(path.join(__dirname, 'projection.json'));
const source = JSON.parse(sourceBytes);
const scope = {SSSDisplayNavigation: navigation, performance};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'render.js'), 'utf8'), scope);
const law = scope.SSSInterlocutorModules.get('organism:crawlerbait')._law;
const growth = law.buildGrowth(source.routes);
const visits = law.buildVisits(source);
const empty = () => ({places: 0, count: 0, re: 0, im: 0, form: [0, 0, 0, 0], beings: new Set()});
function addMoment(target, node) {
  target.count += node.count;
  target.re += node.re;
  target.im += node.im;
  for (let i = 0; i < 4; i++) target.form[i] += node.form[i];
}
function numbers(place) {
  return [place.places, place.beings.size, place.count, place.re, place.im, ...place.form];
}
// A place can move down when its address differentiates. Use its address AT the
// chosen instant. Prefix aggregation is spatial; the owner's four-visit fold is temporal.
function snapshot(time) {
  const byAddress = new Map();
  for (const route of growth.routesAt(time)) {
    const visit = visits.at(route.path, time);
    const events = visits.places.get(route.path)?.events || [];
    const distinct = new Set(events.slice(0, visit.count).map(event => event.id));
    const sum = empty();
    for (const {node} of visit.roots) addMoment(sum, node);
    for (let i = 0; i <= route.address.length; i++) {
      const prefix = route.address.slice(0, i);
      let place = byAddress.get(prefix);
      if (!place) byAddress.set(prefix, place = empty());
      place.places++;
      addMoment(place, sum);
      for (const being of distinct) place.beings.add(being);
    }
  }
  return byAddress;
}
const pairs = GENES.flatMap(a => GENES.map(b => a + b));
const windowOffsets = ['', ...GENES, ...pairs];
function emit(key, focus, offsets, snap) {
  const bytes = Buffer.alloc(offsets.length * 9 * 8);
  offsets.forEach((offset, i) => {
    const state = numbers(snap.get(focus + offset) || empty());
    state.forEach((x, j) => bytes.writeDoubleLE(x, (i * 9 + j) * 8));
  });
  fs.writeFileSync(path.join(out, key + '.bin'), bytes);
  return bytes.length;
}
// Independent reference from individual public encounters. Deduplicates Being
// identities across places; phase and form follow the published phenotype.
const genomes = new Map(source.crawlers.map(c => [c.id, c.genome || c.id]));
function check(time, requested, snap) {
  const raw = new Map([...requested].map(address => [address, empty()]));
  for (const route of source.routes) {
    const address = growth.address(route.path, time);
    if (!address) continue;
    for (let i = 0; i <= address.length; i++) {
      const slot = raw.get(address.slice(0, i));
      if (slot) slot.places++;
    }
  }
  for (const e of source.encounters) {
    if (Date.parse(e.t) > time) continue;
    const address = growth.address(e.path, time);
    assert.ok(address, 'Encounter must have a historical place');
    const seed = parseInt((genomes.get(e.crawler) || e.crawler).slice(0, 8), 16) >>> 0;
    const phase = seed / 4294967296 * Math.PI * 2;
    for (let i = 0; i <= address.length; i++) {
      const slot = raw.get(address.slice(0, i));
      if (!slot) continue;
      slot.beings.add(e.crawler); slot.count++;
      slot.re += Math.cos(phase); slot.im += Math.sin(phase);
      for (let k = 0; k < 4; k++) slot.form[k] += .6 + .4 * ((seed >>> (8 * k)) & 255) / 255;
    }
  }
  let worst = 0;
  for (const [address, reference] of raw) {
    const expected = numbers(reference), actual = numbers(snap.get(address) || empty());
    assert.deepEqual(actual.slice(0, 3), expected.slice(0, 3));
    for (let j = 3; j < actual.length; j++) {
      const error = Math.abs(expected[j] - actual[j]);
      worst = Math.max(error, worst);
      assert.ok(error < 1e-8 + 1e-11 * expected[2], 'Moment mismatch at ' + address);
    }
  }
  return worst;
}
// Optional single look: output-dir, exact UTC instant (ISO), local address.
// A direct arriving witness reads the window. An adjacent inward move can reuse
// five records from the same time and source generation and read only its rim.
if (at !== undefined) {
  const time = Date.parse(at);
  const focus = requestedAddress;
  if (!Number.isFinite(time) || time > Date.parse(source.raw_capture_end) ||
      time < Date.parse(source.raw_capture_start) || !/^[wxzy]*$/.test(focus)) {
    throw Error('Expected a time in this capture and a local address');
  }
  const snap = snapshot(time);
  if (!snap.has(focus)) throw Error('This address was not realized at this instant');
  const baseBytes = emit('entry', focus, windowOffsets, snap);
  const refinements = [];
  for (const gene of GENES) {
    if (snap.has(focus + gene)) {
      emit(gene + '-detail', focus + gene, pairs, snap);
      refinements.push(gene);
    }
  }
  console.log(JSON.stringify({focus, time, order:GENES, baseBytes, refinements,
    sourceSha256:crypto.createHash('sha256').update(sourceBytes).digest('hex')}));
  process.exit(0);
}
const begin = growth.births.find(b => Number.isFinite(b.t))?.t;
const end = Date.parse(source.raw_capture_end);
const split = growth.births.find(b => b.t > begin && b.changes.some(c => c.from));
assert.ok(split, 'A real historical split is required for this witness');
const shift = split.changes.find(c => c.from);
const frames = [['before', split.t - 1], ['after', split.t], ['latest', end]];
const cases = [];
for (const [key, time] of frames) {
  const snap = snapshot(time);
  const scopes = new Set(['', GENES[0], shift.from, shift.to]);
  const addresses = new Set([...scopes].flatMap(a => windowOffsets.map(s => a + s)));
  const maxAbsoluteError = check(time, addresses, snap);
  const baseBytes = emit(key + '-entry', '', windowOffsets, snap);
  const refinementBytes = emit(key + '-w-detail', 'w', pairs, snap);
  emit(key + '-w-check', 'w', windowOffsets, snap);
  cases.push({key, time, checkedAddresses: addresses.size, maxAbsoluteError, baseBytes, refinementBytes,
    places: snap.get('').places, encounters: snap.get('').count, distinctBeings: snap.get('').beings.size});
}
console.log(JSON.stringify({sourceSha256: crypto.createHash('sha256').update(sourceBytes).digest('hex'),
  order: GENES, split: {from:shift.from, to:shift.to, time:split.t}, cases}, null, 2));
