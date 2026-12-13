'use strict';
const {test,before} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let album;
before(async()=>{
  const src=fs.readFileSync(path.join(__dirname,'public/schattenseiten/album.js'));
  album=await import('data:text/javascript;base64,'+src.toString('base64'));
});

function pages() {
  // Shot 0 belongs to a discarded draft. 1 cuts the negative of a projection,
  // and 2 cuts the negative of the first page that used 1.
  return {
    library:[[2,1,0],[2,3,1],[0,[[50,225,330,480,28,1]]]],
    shots:[[0,220,220,290,0],[1,420,551,451,45],[2,301,345,300,-17]],
    parents:[-1,-1,2],
    book:[[1,[]],[0,[]],[1,[[50,225,330,480,28,0]]],[0,[[51,432,576,530,16,1]]]],
    pages:[[1,[[49,400,400,400,0,0]]]], chosen:[0]
  };
}

test('only bound pages and reachable cut ancestry survive a reload',()=>{
  const w=pages(), snapshot=JSON.stringify(w);
  const data=album.edition(w);
  assert.equal(JSON.stringify(w),snapshot);
  assert.deepEqual(data.parents,[-1,2]);
  assert.deepEqual(data.library,[[2,3,1],[0,[[49,225,330,480,28,1]]]]);
  assert.deepEqual(data.shots,[[0,420,551,451,45],[1,301,345,300,-17]]);
  assert.deepEqual(data.book[3],[0,[[50,432,576,530,16,1]]]);
  assert.equal(data.pages,undefined);
  assert.equal(data.chosen,undefined);
  const store=new Map();
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  album.writeAlbum(storage,data);
  assert.deepEqual(album.readAlbum(storage),data);
  assert.deepEqual(album.edition(data),data);
  album.writeAlbum(storage,{book:data.book.slice(0,2)});
  assert.equal(store.size,0);
});

test('reject cyclic and out-of-range references before drawing',()=>{
  for(const corrupt of [
    d=>d.parents[1]=100, d=>d.library[1][1][0][0]=50,
    d=>d.library[0][1]=6, d=>d.shots[0][4]=181,
    d=>d.book[2][1][0][5]=2, d=>d.book[2][1][0][0]=51
  ]){
    const data=album.edition(pages());
    corrupt(data);
    assert.throws(()=>album.readAlbum({getItem:()=>JSON.stringify(data)}));
  }
  assert.throws(()=>album.readAlbum({getItem:()=>'{'}));
  assert.throws(()=>album.writeAlbum({setItem(){throw Error('quota')}},album.edition(pages())),/quota/);
});
