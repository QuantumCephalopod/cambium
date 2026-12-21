import { TET } from './runner-format.mjs';
import { Optics } from './runner-scene.mjs';
import { createVortex } from './runner-vortex.mjs';

export const MAX_TRACE_BYTES = 16 * 1024 ** 2;
export const MAX_RANK = 4;
const TICK_MS = 1450;

export function decodeTrace(bytes, name) {
  if (bytes.byteLength > MAX_TRACE_BYTES) throw Error('TETRA > 16 MiB');
  const buf = bytes instanceof ArrayBuffer ? bytes :
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const trace = TET.file(buf);
  if (trace.dim !== 'T' || trace.arity !== 4 || trace.rank > MAX_RANK || trace.sites !== [0,4,10,34,130][trace.rank])
    throw Error('TETRA v3 · T¹–T⁴');
  for (const f of trace.values) {
    if (f.fields.some(plane => !plane.every(Number.isFinite))) throw Error('Nicht-endliches Feld / non-finite field');
  }
  return trace.values.map(raw => ({
    name, tick: String(raw.tick), rank: trace.rank, sites: trace.sites, mesh: trace.mesh, raw,
    psi: trace.rank === 1 && trace.sites === 4 ? [...Array(4)].map((_, i) => TET.pair(raw, 1, i)) : null,
  }));
}

export function mountInspector(stage, meshURL, { onUnavailable, onError } = {}) {
  const canvas = stage.querySelector('canvas'), tip = stage.querySelector('.tet-vortex-tip');
  const selected = stage.querySelector('.tet-vortex-site');
  const meshCache = new Map(), controller = new AbortController();
  const vortex = createVortex();
  let scene, frame, serial = 0, raf = 0, alive = true, playing = false, useVortex = false, picked = -1;
  const describe = index => {
    const [re, im] = TET.pair(frame?.raw, 0, index);
    const [gr, gi] = TET.pair(frame?.raw, 5, index);
    const v = (r, i) => r.toPrecision(4) + (i < 0 ? '' : '+') + i.toPrecision(4) + 'i';
    return scene.m.title(index) + ' · ψ ' + v(re, im) + ' · ^~ ' + v(gr, gi);
  };
  const select = i => {
    picked = i;scene.selected = i;
    selected.textContent = describe(i);
  };
  try { scene = new Optics.Scene(canvas, tip, { describe, select }); }
  catch (err) { vortex.dispose();throw err; }
  function draw(now) {
    raf = 0;
    if (!alive || stage.hidden || !frame) return;
    scene.track(now);
    if (useVortex) {
      vortex.frame(now, scene, null, frame.raw, null, { speed: 1000 / TICK_MS, playing });
      if (!vortex.supported()) {
        useVortex = false;vortex.toggle(false);
        onUnavailable?.();
      }
    }
    raf = requestAnimationFrame(draw);
  }
  function activate() { if (!raf && alive && !stage.hidden && frame) raf = requestAnimationFrame(draw); }
  function mesh(key) {
    if (!meshCache.has(key)) meshCache.set(key,
      fetch(meshURL(key + '.mesh'), { signal: controller.signal }).then(r => {
        if (!r.ok) throw Error('Mesh · ' + r.status);
        return r.arrayBuffer();
      }).then(TET.mesh).catch(err => { meshCache.delete(key);throw err; }));
    return meshCache.get(key);
  }
  return {
    async show(next, flag) {
      const job = ++serial;
      useVortex = flag;vortex.toggle(flag);
      stage.hidden = false;
      if (frame === next) { activate();return; }
      if (frame?.mesh !== next.mesh) {
        frame = null;picked = -1;
        selected.textContent = '';scene.clear();
      }
      try {
        const grid = await mesh(next.mesh);
        if (!alive || serial !== job) return;
        if (grid.sites !== next.sites || grid.rank !== next.rank || grid.arity !== 4)
          throw Error('TETRA / Mesh mismatch');
        frame = next;scene.setMesh(grid, false);scene.fit();
        const field = TET.field(next.raw, 0, next.sites);
        scene.setField(field, picked, field.hi || 1);
        if (picked >= 0) selected.textContent = describe(picked);
        activate();
      } catch (err) { if (alive && serial === job) onError?.(err); }
    },
    setPlaying(flag) { playing = flag; },
    zoom(factor) {
      if (!frame) return;
      const pos = [scene.w / 2, scene.h / 2];scene.zoomAt(pos, pos, factor);
    },
    hide() {
      ++serial;stage.hidden = true;vortex.toggle(false);
      cancelAnimationFrame(raf);raf = 0;
    },
    dispose() {
      alive = false;this.hide();controller.abort();scene.resize.disconnect();
      vortex.dispose();scene.clear();
    },
  };
}

export { TICK_MS };
