/* The same sheet as Schattenseiten's Display renderer, seen off its shadow axis.
 * The host owns the images, navigation and labels. This view only owns the canvas. */
const radians = Math.PI / 180;
const turn = (x, y, z) => {
  const angle = Math.hypot(x, y, z), s = angle ? Math.sin(angle / 2) / angle : 0;
  return [Math.cos(angle / 2), x * s, y * s, z * s];
};
const unit = q => {
  const n = Math.hypot(...q);
  return q.map(v => v / n);
};
function compose([w, x, y, z], [a, b, c, d]) {
  return unit([
    w*a - x*b - y*c - z*d, w*b + x*a + y*d - z*c,
    w*c - x*d + y*a + z*b, w*d + x*c - y*b + z*a
  ]);
}
const home = compose(turn(0, 0, 5*radians),
  compose(turn(-15*radians, 0, 0), turn(0, -21*radians, 0)));
const sheet = [1, 0, 0, 0];
const tileScale = .94;
const mix = (a, b, t) => a + (b - a) * t;
// Follow the shorter spherical arc even when a saved view has rolled
// through several complete revolutions.
function interpolate(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const dot = a.reduce((s, v, i) => s + v * b[i], 0);
  const sign = dot < 0 ? -1 : 1;
  if (Math.abs(dot) > .9995) return unit(a.map((v, i) => mix(v, sign * b[i], t)));
  const angle = Math.acos(Math.abs(dot)), divisor = Math.sin(angle);
  const x = Math.sin((1 - t) * angle) / divisor, y = sign * Math.sin(t * angle) / divisor;
  return a.map((v, i) => v * x + b[i] * y);
}

// Snapshots are scalar-first quaternions [w, x, y, z]. Keep a previously
// rendered unit pose bit-for-bit, even across repeated visits to a work.
function restorePose(value) {
  if (!Array.isArray(value) || value.length !== 4 || !value.every(Number.isFinite)) return home;
  const n = Math.hypot(...value);
  if (!Number.isFinite(n) || n < 1e-12) return home;
  return Math.abs(n - 1) < 1e-12 ? value.slice() : unit(value);
}

function rotate([w, x, y, z], [a, b, c]) {
  const u = 2*(y*c - z*b), v = 2*(z*a - x*c), t = 2*(x*b - y*a);
  return { x: a + w*u + y*t - z*v, y: b + w*v + z*u - x*t, z: c + w*t + x*v - y*u };
}

// Display's TILE_SCALE contracts each leaf about its own centre. Neither row
// nor column is a spatial coordinate here; all three axes come from cellTet.
function leaf(tile) {
  const tet = globalThis.SSSDisplayNavigation.cellTet(tile.path);
  const center = [0, 1, 2].map(i => tet.reduce((sum, p) => sum + p[i], 0) / 4);
  const corners = tet.map(p => p.map((v, i) => center[i] + tileScale * (v - center[i])));
  const radius = Math.hypot(...corners[0].map((v, i) => v - center[i]));
  return { tile, center, corners, radius };
}

// Source UVs in the order of SSSDisplayNavigation.V0. For each opposite
// vertex, list the right angle of its UV triangle, then its U and V neighbours.
const uv = [[1, 0], [0, 1], [0, 0], [1, 1]];
const faces = [[1, 3, 2], [0, 2, 3], [3, 1, 0], [2, 0, 1]];
function project(leaves, pose, width, height, depth, sheetCanvas) {
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  const cells = leaves.map(({ tile, center, corners, radius }) => {
    const middle = rotate(pose, center);
    const vertices = corners.map(p => {
      const v = rotate(pose, p);
      left = Math.min(left, v.x); right = Math.max(right, v.x);
      bottom = Math.min(bottom, v.y); top = Math.max(top, v.y);
      return v;
    });
    return { tile, middle, vertices, radius };
  });
  // At rest the occupied rectangle spans eight columns and seven rows,
  // inset by half the tile gutter on each side. Fit that same rectangle
  // through the turn so even a sideways saved view stays inside the canvas.
  const roomHeight = sheetCanvas ? height * 7 / 8 : height;
  const centerY = mix(height * 9 / 16, height - roomHeight / 2, depth);
  const aspect = mix(width / height, 1, depth);
  const w = mix(width * (7 + tileScale) / 8, .925 * width, depth);
  const h = mix(height * (6 + tileScale) / 8, .925 * roomHeight, depth);
  const sy = Math.min(w / (aspect * (right - left)), h / (top - bottom));
  const sx = sy * aspect;
  const cx = (right + left) / 2, cy = (top + bottom) / 2;
  // The leaves sit inside disjoint equal grid cubes. In parallel projection
  // any overlapping pair is ordered by its centres along the viewing axis.
  cells.sort((a, b) => a.middle.z - b.middle.z);
  const triangles = [];
  for (const { tile, middle, vertices, radius } of cells) {
    const points = vertices.map(p => ({
      x: width / 2 + sx * (p.x - cx), y: centerY - sy * (p.y - cy)
    }));
    vertices.forEach((v, i) => {
      // The outward normal of a regular tetrahedron face points away from
      // its opposite corner. Only the faces facing the camera can be hit.
      const nz = (middle.z - v.z) / radius;
      if (nz <= 1e-6) return;
      const nx = (middle.x - v.x) / radius, ny = (middle.y - v.y) / radius;
      const shade = .39 * (1 - nz) + .11 * (1 - middle.z) - .08 * (nx + ny);
      const [i0, i1, i2] = faces[i];
      triangles.push({ tile, shade, origin: uv[i0], a: points[i0], b: points[i1], c: points[i2] });
    });
  }
  return triangles;
}

function edge(a, b, x, y) {
  return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
}
function hit(triangles, x, y) {
  for (let i = triangles.length - 1; i >= 0; i--) {
    const { a, b, c, tile } = triangles[i];
    const p = edge(a, b, x, y), q = edge(b, c, x, y), r = edge(c, a, x, y);
    if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) return tile;
  }
  return null;
}

// If the centre is in a gap, take the nearest face centroid and pick at
// that exact point. A fully occluded work can never acquire keyboard focus.
function central(triangles, x, y) {
  const direct = hit(triangles, x, y);
  if (direct || !triangles.length) return direct;
  let distance = Infinity, px, py;
  for (const { a, b, c } of triangles) {
    const u = (a.x + b.x + c.x) / 3, v = (a.y + b.y + c.y) / 3;
    const d = (u - x)**2 + (v - y)**2;
    if (d < distance) { distance = d; px = u; py = v; }
  }
  return hit(triangles, px, py);
}

function drawFace(ctx, { tile, shade, origin: [u, v], a, b, c }, hover, rows, depth) {
  const hot = hover === tile, muted = rows.size && !rows.has(tile.row) && !hot;
  const img = tile.img;
  const ready = img.complete && img.naturalWidth;
  const aspect = ready && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
  const w = mix(Math.min(1, aspect), 1, depth), h = mix(Math.min(1, 1 / aspect), 1, depth);
  // On the sheet, draw the flat pair as one image. Two antialiased triangle
  // clips would otherwise show a hairline across the unshaded photograph.
  if (depth === 0) {
    if (u || v || !ready) return;
    const width = b.x - a.x, height = c.y - a.y;
    ctx.drawImage(img, a.x + width*(1-w)/2, a.y + height*(1-h)/2, width*w, height*h);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y);
  ctx.closePath();
  if (ready) {
    ctx.save();
    ctx.clip();
    const su = u ? -1 : 1, sv = v ? -1 : 1;
    ctx.transform((b.x-a.x)*su, (b.y-a.y)*su, (c.x-a.x)*sv, (c.y-a.y)*sv, a.x, a.y);
    ctx.drawImage(img, (1-w)/2 - u, (1-h)/2 - v, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#405367';
    ctx.fill();
  }
  // A cool wash gives distant faces depth without changing the source.
  ctx.fillStyle = '#0c2032';
  ctx.globalAlpha = depth * (muted ? .76 + shade * .24 : Math.max(0, shade) * (hot ? .56 : 1));
  ctx.fill();
  ctx.globalAlpha = depth;
  ctx.lineWidth = hot ? 2 : .65;
  ctx.strokeStyle = hot ? '#f1bf77' : 'rgba(11,27,42,.35)';
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function SchattenRaum(canvas, tiles, {
  onSelect, onHover, pose: initialPose, fromSheet = false, sheetCanvas = fromSheet
} = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Schattenseiten requires a 2D canvas');
  const viewport = canvas.ownerDocument?.defaultView || globalThis;
  const leaves = tiles.map(leaf);
  const reduced = viewport.matchMedia?.('(prefers-reduced-motion: reduce)');
  const cleanup = [];
  function listen(target, event, fn) {
    target.addEventListener(event, fn);
    cleanup.push(() => target.removeEventListener(event, fn));
  }
  const { cursor, touchAction } = canvas.style;
  const tabIndex = canvas.getAttribute('tabindex');
  if (tabIndex == null) canvas.tabIndex = 0;
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  let goal = restorePose(initialPose), triangles = [], rows = new Set(), hover = null;
  let depth = fromSheet && !reduced?.matches ? 0 : 1;
  let pose = depth ? goal : sheet, leaving = false;
  let transition = depth ? null : { start: null, pose, depth, duration: 650 };
  let pointer = null, drag = null, keyboard = false, disposed = false;
  let width = 0, height = 0, frame = null, lastTime = 0, dirty = true;

  function invalidate() {
    if (!disposed && frame == null) frame = viewport.requestAnimationFrame(paint);
  }
  function releaseDrag() {
    const id = drag?.id;
    drag = null;
    if (id != null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    width = rect.width; height = rect.height;
    if (!(width > 0 && height > 0)) {
      triangles = [];
      releaseDrag();
      pointer = null;
      setHover(null);
      return;
    }
    const dpr = Math.min(viewport.devicePixelRatio || 1, 2.5, Math.sqrt(4000000 / (width * height)));
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    ctx.lineJoin = 'round';
    ctx.imageSmoothingQuality = 'medium';
    dirty = true;
    invalidate();
  }
  function setHover(next) {
    const current = leaving ? 'default' : drag?.moved ? 'grabbing' : next ? 'pointer' : 'grab';
    if (canvas.style.cursor !== current) canvas.style.cursor = current;
    if (next === hover) return false;
    hover = next;
    onHover?.(next);
    return true;
  }
  function updateHover() {
    if (leaving || transition || drag?.moved) return setHover(null);
    if (keyboard) return setHover(central(triangles, width / 2, sheetCanvas ? height*9/16 : height/2));
    return setHover(pointer ? hit(triangles, pointer.x, pointer.y) : null);
  }
  function interruptEntry() {
    if (!transition || leaving) return;
    transition = null;
    goal = pose;
  }
  function toSheet(done) {
    if (disposed || leaving) return;
    leaving = true;
    releaseDrag();
    pointer = null;
    keyboard = false;
    setHover(null);
    if (disposed) return;
    goal = sheet;
    const instant = reduced?.matches || !width || !height || (depth === 0 && pose === sheet);
    transition = { start: null, pose, depth, duration: instant ? 0 : 550, done };
    if (instant) {
      if (frame != null) viewport.cancelAnimationFrame(frame);
      paint(lastTime);
    } else invalidate();
  }
  function step(time) {
    const dt = Math.min(42, Math.max(1, time - lastTime));
    if (transition) {
      const t = transition;
      t.start ??= time;
      const progress = !t.duration || reduced?.matches || !width || !height ? 1 :
        Math.max(0, Math.min(1, (time - t.start) / t.duration));
      const eased = progress * progress * (3 - 2 * progress);
      pose = interpolate(t.pose, goal, eased);
      depth = mix(t.depth, leaving ? 0 : 1, eased);
      dirty = true;
      if (progress === 1) {
        transition = null;
        return t.done;
      }
      invalidate();
      return;
    }
    // Interrupting an entry gives rotation to the pointer immediately. Keep
    // the camera still during a tap, then settle the light and framing.
    if (!leaving && depth < 1 && (!drag || drag.moved)) {
      depth = reduced?.matches || depth > .999 ? 1 : mix(depth, 1, 1 - Math.exp(-dt / 65));
      dirty = true;
      if (depth < 1) invalidate();
    }
    if (pose !== goal) {
      const dot = pose.reduce((s, v, i) => s + v * goal[i], 0);
      if (reduced?.matches || Math.abs(dot) > .99999997) pose = goal;
      else {
        pose = interpolate(pose, goal, 1 - Math.exp(-dt / (drag ? 26 : 84)));
        invalidate();
      }
      dirty = true;
    }
  }
  function paint(time) {
    frame = null;
    if (disposed || ((!width || !height) && !leaving)) return;
    const done = step(time);
    lastTime = time;
    if (!width || !height) { done?.(); return; }
    if (dirty) { triangles = project(leaves, pose, width, height, depth, sheetCanvas); dirty = false; }
    updateHover();
    if (disposed) return;
    ctx.clearRect(0, 0, width, height);
    for (const face of triangles) drawFace(ctx, face, hover, rows, depth);
    done?.();
  }
  function position(event) {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  function down(e) {
    if (leaving || drag || !width || !height || e.isPrimary === false || e.button !== 0) return;
    interruptEntry();
    canvas.focus({ preventScroll: true });
    keyboard = false;
    pointer = position(e);
    goal = pose;
    drag = { id: e.pointerId, start: pointer, last: pointer, moved: false };
    canvas.setPointerCapture(e.pointerId);
    if (updateHover()) invalidate();
  }
  function move(e) {
    if (leaving || e.isPrimary === false || (drag && drag.id !== e.pointerId)) return;
    keyboard = false;
    pointer = position(e);
    if (!drag) {
      if (updateHover()) invalidate();
      return;
    }
    const dx = pointer.x - drag.last.x, dy = pointer.y - drag.last.y;
    if (!drag.moved && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 7 : 4)) return;
    drag.moved = true;
    drag.last = pointer;
    const rate = Math.PI * 1.2 / Math.max(1, Math.min(width, height));
    goal = compose(turn(dy * rate, dx * rate, 0), goal);
    invalidate();
  }
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const state = drag;
    releaseDrag();
    const released = e.type === 'pointerup';
    const p = released ? position(e) : null;
    const tap = released && !state.moved &&
      Math.hypot(p.x - state.start.x, p.y - state.start.y) < (e.pointerType === 'touch' ? 7 : 4);
    const selected = tap && hit(triangles, p.x, p.y);
    pointer = e.pointerType === 'touch' ? null : p;
    if (updateHover() || depth < 1) invalidate();
    if (selected && !disposed) onSelect?.(selected);
  }
  function reset() {
    if (disposed || leaving) return;
    interruptEntry();
    goal = home;
    invalidate();
  }
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || drag) return;
    const step = (e.shiftKey ? 3 : 12) * radians;
    const rotation = {
      ArrowLeft: [0,-step,0], ArrowRight: [0,step,0], ArrowDown: [step,0,0],
      ArrowUp: [-step,0,0], q: [0,0,step], e: [0,0,-step]
    }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    const choose = e.key === 'Enter' || e.key === ' ';
    if (!rotation && !choose && e.key !== 'Home') return;
    e.preventDefault();
    e.stopPropagation();
    if (leaving) return;
    interruptEntry();
    keyboard = true;
    pointer = null;
    if (rotation) goal = compose(turn(...rotation), goal);
    else if (choose) {
      updateHover();
      if (hover && !e.repeat) onSelect?.(hover);
    } else reset();
    invalidate();
  }

  for (const tile of tiles) {
    listen(tile.img, 'load', invalidate);
    listen(tile.img, 'error', invalidate);
  }
  listen(canvas, 'pointerdown', down);
  listen(canvas, 'pointermove', move);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, event, end);
  listen(canvas, 'pointerleave', () => {
    if (!drag) { pointer = null; if (updateHover()) invalidate(); }
  });
  listen(canvas, 'keydown', key);
  listen(canvas, 'focus', () => {
    if (!leaving && canvas.matches(':focus-visible')) { keyboard = true; invalidate(); }
  });
  listen(canvas, 'blur', () => { keyboard = false; pointer = null; invalidate(); });
  listen(viewport, 'resize', resize);
  const observer = viewport.ResizeObserver ? new viewport.ResizeObserver(resize) : null;
  observer?.observe(canvas);
  resize();

  return {
    reset, toSheet,
    getPose() { return pose.slice(); },
    highlight(next) {
      if (disposed || leaving) return;
      const selected = new Set(next == null ? [] : Array.isArray(next) ? next : [next]);
      if (selected.size === rows.size && [...selected].every(n => rows.has(n))) return;
      rows = selected;
      invalidate();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      transition = null;
      observer?.disconnect();
      for (const remove of cleanup) remove();
      if (frame != null) viewport.cancelAnimationFrame(frame);
      releaseDrag();
      if (tabIndex == null) canvas.removeAttribute('tabindex');
      Object.assign(canvas.style, { cursor, touchAction });
      ctx.clearRect(0, 0, width, height);
      if (hover) onHover?.(null);
    }
  };
}
