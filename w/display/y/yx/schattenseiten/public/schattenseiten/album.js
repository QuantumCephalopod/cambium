/* A sheet is [paper, stickers]. A sticker is [id, x, y, side, degrees, ink].
   IDs 0..48 index the original photographs. Higher IDs point backwards
   through shots [source, x, y, side, degrees] into frozen sheets or
   projections [2, arrangement, negative]. No image bytes leave the browser. */
export const key = 'schattenseiten.heft.1';
export const W=864, H=1152, N=512;

export function edition(w) {
  // Retain only the ancestry of deliberately left pages. Drafts, unplaced
  // finds, selection and undo history belong to the open exhibition.
  const used = new Set(), sources = new Map(), ids = new Map();
  function visit(sheet) {
    if (sheet[0] !== 2) for (const [id] of sheet[1]) if (id >= 49) used.add(id-49);
  }
  w.book.forEach(visit);
  for (let i=w.shots.length-1;i>=0;i--) {
    if (used.has(i)) visit(w.library[w.shots[i][0]]);
  }
  function remap(sheet) {
    if (sheet[0]===2) return sheet;
    return [sheet[0],sheet[1].map(([id,...pose])=>[id<49?id:ids.get(id-49),...pose])];
  }
  const parents=[], shots=[], library=[];
  w.shots.forEach(([source,...pose],i)=>{
    if (!used.has(i)) return;
    if (!sources.has(source)) sources.set(source,library.push(remap(w.library[source]))-1);
    ids.set(i,49+shots.length);
    shots.push([sources.get(source),...pose]);
    parents.push(w.parents[i]);
  });
  return {book:w.book.map(remap), parents, shots, library};
}

export function valid(data) {
  if (!data) return false;
  const {book, shots, library, parents}=data;
  if (![book, shots, library, parents].every(Array.isArray) ||
      book.length<2 || book.length>128 || shots.length>256 ||
      parents.length!==shots.length || library.length>shots.length) return false;
  const index=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
  const pose=(p,len)=>Array.isArray(p)&&p.length===len&&p.every(Number.isInteger)&&
    index(p[1],W+1)&&index(p[2],H+1)&&p[3]>=60&&p[3]<=W*1.35+1&&Math.abs(p[4])<=180;
  const sheet=(s,count)=>Array.isArray(s)&&s.length===2&&index(s[0],2)&&Array.isArray(s[1])&&
    s[1].length<=128&&s[1].every(p=>pose(p,6)&&index(p[0],49+count)&&index(p[5],2));
  if (!book.every(s=>sheet(s,shots.length))) return false;
  return shots.every((crop,i)=>{
    if (!pose(crop,5)||!index(crop[0],library.length)||
        !(parents[i]===-1||index(parents[i],book.length))) return false;
    const source=library[crop[0]];
    // Strictly earlier cuts only, so even corrupt storage cannot introduce a cycle.
    return sheet(source,i)||(Array.isArray(source)&&source.length===3&&
      source[0]===2&&index(source[1],6)&&index(source[2],2));
  });
}

export function readAlbum(storage) {
  const raw=storage.getItem(key);
  if (raw===null) return null;
  if (raw.length>500000) throw new Error('Oversize album');
  const data=JSON.parse(raw);
  if (!valid(data)) throw new Error('Invalid album');
  return data;
}

export function writeAlbum(storage, data) {
  if (data.book.length===2) return storage.removeItem(key);
  const raw=JSON.stringify(data);
  if (raw.length>500000 || !valid(data)) throw new Error('Album capacity reached');
  storage.setItem(key,raw);
}
