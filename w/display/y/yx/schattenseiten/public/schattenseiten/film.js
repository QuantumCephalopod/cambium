/* Optional frame controls for the admitted animated WebP. The gallery owns the
   blob URL and its lifetime. A change of panel need not decode the film again. */
export function SchattenFilm(key) {
  const count = 32;
  const request = new AbortController();
  const frames = [];
  let surface, decoder, closed = false, begun = false, ready = false;
  let at = 0, playing = true, timer, deadline;

  function stopClock() {
    clearTimeout(timer);
    timer = null;
  }
  function release() {
    stopClock();
    ready = false;
    if (decoder && !decoder.closed) decoder.close();
    decoder = null;
    for (const f of frames) f.image.close();
    frames.length = 0;
  }
  function restorePhoto() {
    if (!surface) return;
    const {canvas, track, photo} = surface;
    canvas.hidden = track.hidden = true;
    photo.style.visibility = '';
    track.parentElement?.classList.remove('can-seek');
  }
  function draw() {
    if (!ready || !surface || closed) return false;
    const {canvas, ctx, range, control, label, play, pause, frame} = surface;
    try {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(frames[at].image, 0, 0);
    } catch {
      restorePhoto();
      release();
      return false;
    }
    const n = at + 1;
    range.max = String(count);
    range.value = String(n);
    const position = String(n).padStart(2, '0') + ' / ' + count;
    label.textContent = position;
    range.setAttribute('aria-valuetext', frame + ' ' + position);
    range.style.setProperty('--played', (at / (count - 1) * 100) + '%');
    control.title = playing ? pause : play;
    control.setAttribute('aria-label', control.title);
    control.classList.toggle('paused', !playing);
    return true;
  }
  function advance() {
    if (closed || !ready || !playing || !surface || document.hidden) return;
    const now = performance.now();
    let n = 0;
    do {
      at = (at + 1) % count;
      deadline += frames[at].ms;
    } while (deadline <= now && ++n < count);
    if (deadline <= now) deadline = now + frames[at].ms;
    if (draw()) timer = setTimeout(advance, Math.max(1, deadline - performance.now()));
  }
  function schedule() {
    stopClock();
    if (!playing || !surface || !ready || closed || document.hidden) return;
    deadline = performance.now() + frames[at].ms;
    timer = setTimeout(advance, frames[at].ms);
  }
  function reveal() {
    if (!surface || closed || !ready) return;
    const {canvas, track, photo} = surface;
    canvas.width = frames[0].image.displayWidth;
    canvas.height = frames[0].image.displayHeight;
    if (!draw()) return;
    canvas.hidden = track.hidden = false;
    photo.style.visibility = 'hidden';
    track.parentElement.classList.add('can-seek');
    schedule();
  }
  async function prepare(photo) {
    if (begun || closed || !photo.complete || photo.naturalWidth !== 512 ||
        photo.dataset.size !== '512' || typeof ImageDecoder !== 'function') return;
    const url = photo.currentSrc || photo.src;
    if (!url?.startsWith('blob:')) return;
    begun = true;
    try {
      const response = await fetch(url, {signal: request.signal, credentials: 'omit'});
      if (!response.ok || closed) return;
      const data = await response.arrayBuffer();
      if (closed) return;
      decoder = new ImageDecoder({type: 'image/webp', data, preferAnimation: true});
      await decoder.tracks.ready;
      if (closed) return;
      if (decoder.tracks.selectedTrack.frameCount !== count) throw Error('Schattenseiten · Bildfolge');
      for (let frameIndex = 0; frameIndex < count; frameIndex++) {
        const {image} = await decoder.decode({frameIndex});
        if (closed) { image.close(); return; }
        if (!Number.isFinite(image.duration) || image.duration <= 0 ||
            image.displayWidth !== 512 || image.displayHeight !== 512) {
          image.close();
          throw Error('Schattenseiten · Zeitspur');
        }
        frames.push({image, ms: image.duration / 1000});
      }
      decoder.close();
      decoder = null;
      ready = true;
      reveal();
    } catch {
      restorePhoto();
      release();
    }
  }
  function detach() {
    if (!surface) return;
    stopClock();
    surface.signal.removeEventListener('abort', detach);
    surface.events.abort();
    restorePhoto();
    surface = null;
  }
  function attach(panel, words, signal) {
    if (closed || signal.aborted) return;
    detach();
    const canvas = panel.querySelector('.film-frame');
    const photo = panel.querySelector('img[data-art^="animation/"]');
    const track = panel.querySelector('.film');
    const ctx = canvas?.getContext('2d');
    if (!ctx || !track || photo?.dataset.art !== key) return;
    const control = track.querySelector('button');
    const range = track.querySelector('input');
    const label = track.querySelector('output');
    if (!control || !range || !label) return;
    const events = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, {signal: events.signal});
    surface = {canvas, ctx, photo, track, control, range, label, signal, events, ...words};
    signal.addEventListener('abort', detach, {once: true});
    on(document, 'visibilitychange', schedule);
    on(control, 'click', () => {
      if (!ready) return;
      playing = !playing;
      draw();
      schedule();
    });
    on(range, 'input', () => {
      if (!ready) return;
      restore({key, frame: Number(range.value), playing: false});
    });
    if (ready) reveal();
    else {
      on(photo, 'load', () => prepare(photo));
      prepare(photo);
    }
  }
  function getPosition() {
    return {key, frame: at + 1, playing};
  }
  function restore(position) {
    if (closed || position?.key !== key || !Number.isInteger(position.frame) ||
        position.frame < 1 || position.frame > count || typeof position.playing !== 'boolean') return false;
    at = position.frame - 1;
    playing = position.playing;
    draw();
    schedule();
    return true;
  }
  function destroy() {
    if (closed) return;
    closed = true;
    detach();
    request.abort();
    release();
  }
  return {key, attach, destroy, getPosition, restore};
}
