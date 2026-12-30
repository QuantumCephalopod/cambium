// The owner supplies the actual 55 field points. Keep its projection, work objects
// and addresses intact so the overview and the exhibition refer to the same body.
export function SchattenWerk(P, owner) {
  const invalid = what => { throw new Error('Schattenseiten · ' + what); };
  if (P?.organ !== 'schattenseiten' || !Array.isArray(P.works) || P.works.length !== 49 ||
      !Array.isArray(P.ranks) || P.ranks.length !== 3 || typeof owner?.fieldProjection !== 'function') {
    invalid('Projektion');
  }
  const {works, ranks, fat} = P;
  if (typeof fat !== 'string' || !/^https:\/\/[a-z0-9.-]+\/(?:[A-Za-z0-9_-]+\/)*$/.test(fat)) {
    invalid('Medienbasis');
  }

  const byId = new Map(), rows = new Map(), clusters = new Map(), media = new Set();
  for (const [i, r] of ranks.entries()) {
    if (r?.rank !== i + 1 || !Array.isArray(r.rows) || r.rows.length !== (i ? 3 : 1) ||
        (i && (!Array.isArray(r.clusters) || r.clusters.length !== r.rows.length))) {
      invalid('Rang');
    }
    for (const [index, row] of r.rows.entries()) {
      if (row !== rows.size + 1) invalid('Reihe');
      rows.set(row, []);
      if (i) {
        const id = r.clusters[index];
        if (!Number.isSafeInteger(id) || id < 1) invalid('Anordnung');
        clusters.set(row, String(id));
      }
    }
  }
  if (new Set(clusters.values()).size !== 6) invalid('Anordnung');

  const number = id => byId.get(id).index + 1;
  const input = n => works.filter(w => w.rank < n);
  const group = n => works.filter(w => w.rank === n);
  const siblings = row => rows.get(row);
  const cluster = row => clusters.get(row);
  const rank = n => ranks.find(r => r.rank === n);
  for (const [index, w] of works.entries()) {
    if (typeof w?.id !== 'string' || !/^[0-9]{5}$/.test(w.id) || byId.has(w.id) ||
        w.row !== Math.floor(index / 7) + 1 || !rank(w.rank)?.rows.includes(w.row)) {
      invalid('Werk');
    }
    const list = siblings(w.row);
    if (w.still !== 'still/' + w.id + '.webp' ||
        (w.animation !== undefined && w.animation !== 'animation/' + w.id + '.webp')) {
      invalid('Werkmedium');
    }
    media.add(w.still);
    if (w.animation) media.add(w.animation);
    for (const kind of ['cluster_positive', 'cluster_negative']) {
      const key = w[kind];
      if (!cluster(w.row) && key === undefined) continue;
      if (!cluster(w.row) || typeof key !== 'string' || !key.startsWith(kind + '/') ||
          !/^cluster_(?:positive|negative)\/[0-9]{5}\.webp$/.test(key) ||
          (list.length ? list[0][kind] !== key : media.has(key))) {
        invalid('Anordnungsmedium');
      }
      media.add(key);
    }
    byId.set(w.id, {w, index});
    list.push(w);
  }

  // Only an explicitly declared variant of an admitted work can be requested.
  function file(key, size = 512) {
    if ((size !== 64 && size !== 512) || !media.has(key)) invalid('Medium fehlt');
    const variants = P.media_variants?.[size];
    if (!variants || !Object.hasOwn(variants, key) || variants[key] !== 'sizes/' + size + '/' + key) {
      invalid('Medium fehlt');
    }
    return fat + variants[key];
  }
  for (const key of media) {
    file(key, 64);
    file(key, 512);
  }

  const field = owner.fieldProjection(P);
  if (!Array.isArray(field?.points) || field.points.length !== 55) invalid('Geometrie');
  const tiles = field.points.map(p => {
    const work = p?.work;
    const row = work?.row ?? p?.row;
    const list = siblings(row);
    if (!list || typeof p.path !== 'string' || !/^[wxyz]{3}$/.test(p.path)) invalid('Blatt');
    const col = work ? list.indexOf(work) + 1 : 8;
    if (work ? !col || p.kind !== 'work' || p.id !== 'work:' + work.id :
        !cluster(row) || p.kind !== 'cluster' || p.id !== 'cluster:' + cluster(row)) {
      invalid('Blatt');
    }
    return {id:work?.id ?? p.id, kind:p.kind, path:p.path, row, col, work,
      rank:list[0].rank, key:work?.still ?? list[0].cluster_positive};
  }).sort((a,b) => a.row - b.row || a.col - b.col);
  if (new Set(tiles.map(t => t.path)).size !== 55 ||
      new Set(tiles.map(t => t.row + '.' + t.col)).size !== 55) invalid('Geometrie');

  function route(raw) {
    const path = (typeof raw === 'string' ? raw : '').replace(/^#\/?/,'').split('/').filter(Boolean);
    const [id, mode] = path;
    if (id === 'heft') return {page:'heft', projection:/^[2-7]$/.test(mode) ? Number(mode) : null};
    if (byId.has(id)) {
      const {w,index} = byId.get(id);
      const view = w.animation && ['bewegung','vergleich'].includes(mode) ? mode : 'bild';
      return {page:'work', rank:w.rank, row:w.row, work:w, index, mode:view};
    }
    if (id === 'reihe' && /^[1-7]$/.test(mode)) {
      const row = Number(mode);
      const view = row > 1 && ['positiv','negativ'].includes(path[2]) ? path[2] : 'paar';
      return {page:'row', rank:siblings(row)[0].rank, row, mode:view};
    }
    if (id === 'rang' && /^[1-3]$/.test(mode)) return {page:'rank', rank:Number(mode)};
    return {page:'home',mode:id === 'raum' ? 'raum' : 'blatt'};
  }
  function step(state, delta) {
    switch (state.page) {
      case 'row': {
        const next = state.row + delta;
        return rows.has(next) ? 'reihe/' + next + (next > 1 && state.mode !== 'paar' ? '/' + state.mode : '') : null;
      }
      case 'rank': return rank(state.rank + delta) ? 'rang/' + (state.rank + delta) : null;
      case 'work': {
        const next = works[state.index + delta];
        return next ? next.id + (state.mode !== 'bild' && next.animation ? '/' + state.mode : '') : null;
      }
      default: return null;
    }
  }
  function back(state, origin = 'blatt') {
    switch (state.page) {
      case 'work': return state.mode === 'bild' ? 'reihe/' + state.row : state.work.id;
      case 'row': return state.mode !== 'paar' ? 'reihe/' + state.row : state.rank > 1 ? 'rang/' + state.rank : origin;
      case 'heft': return state.projection ? 'reihe/' + state.projection : origin;
      case 'rank': return origin;
      default: return state.mode === 'raum' ? 'blatt' : null;
    }
  }
  const target = tile => tile.work?.id || 'reihe/' + tile.row;
  return {P, works, ranks, tiles, number, input, group, rank, siblings, cluster,
    file, field, target, route, step, back};
}
