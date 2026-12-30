/* One source per sheet slot. The renderer owns the four-way handoff and
   original blobs. This view only owns its object URLs and HTML images. */
export function SchattenLicht(model, source, prioritize) {
  const slots = new Map();
  const sheet = new Set(model.tiles.map(t => t.key));
  let closed = false;

  function sync(s) {
    for (const img of s.views) {
      img.toggleAttribute('data-missing', s.pending === 0 && !s.url);
      if (!s.url || img.getAttribute('src') === s.url) continue;
      img.dataset.size = String(s.size);
      img.src = s.url;
    }
  }

  async function load(s, size) {
    let candidate;
    const {signal} = s.request;
    function discard() {
      if (candidate) URL.revokeObjectURL(candidate);
      candidate = null;
    }
    signal.addEventListener('abort', discard, {once:true});
    try {
      const blob = await source(s.key, size, signal);
      if (signal.aborted || s.size > size) return;
      candidate = URL.createObjectURL(blob);
      // Do not discard a readable low image on a network or decode failure.
      const probe = new Image();
      probe.src = candidate;
      await probe.decode();
      if (signal.aborted || s.size > size) return;
      const previous = s.url;
      s.size = size;
      s.url = candidate;
      candidate = null;
      s.img.src = s.url;
      sync(s);
      if (previous) URL.revokeObjectURL(previous);
    } catch {
      // The other declared tier can still supply this slot.
    } finally {
      signal.removeEventListener('abort',discard);
      discard();
      s.pending--;
      if (!signal.aborted) sync(s);
    }
  }

  function acquire(key) {
    if (slots.has(key)) return slots.get(key);
    const img = new Image();
    img.decoding = 'async';
    img.draggable = false;
    const s = {key, img, views:new Set(), request:new AbortController(), pending:2, size:0, url:null};
    slots.set(key,s);
    load(s,64);
    s.ready = load(s,512);
    return s;
  }

  function retire(s) {
    s.request.abort();
    s.views.clear();
    s.img.removeAttribute('src');
    if (s.url) URL.revokeObjectURL(s.url);
    slots.delete(s.key);
  }

  function bind(root) {
    if (closed) return;
    for (const s of slots.values()) s.views.clear();
    for (const img of root.querySelectorAll('img[data-art]')) {
      const s = acquire(img.dataset.art);
      if (img.hasAttribute?.('data-focus')) prioritize?.(s.key);
      s.views.add(img);
      sync(s);
    }
    for (const s of slots.values()) {
      if (!s.views.size && !sheet.has(s.key)) retire(s);
    }
  }

  function destroy() {
    closed = true;
    for (const s of slots.values()) retire(s);
  }

  const tiles = model.tiles.map(t => ({...t, img:acquire(t.key).img}));
  // The book needs all 55 full-size sources, in work order then row order.
  // Wait for this sheet's existing requests, without fetching a second copy.
  async function originals(signal) {
    const keys = [...model.works.map(w => w.still),
      ...model.tiles.filter(t => !t.work).map(t => t.key)];
    return Promise.all(keys.map(async key => {
      const slot = slots.get(key);
      await slot.ready;
      signal.throwIfAborted();
      if (slot.size !== 512) throw new Error('Missing sheet image');
      await slot.img.decode();
      return slot.img;
    }));
  }
  return {bind, tiles, destroy, originals};
}
