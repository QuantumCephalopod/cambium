/* Local controls, drawn in the same 24-unit grid as the exhibition. */
const paths = {
  'back':'M20 12H4m7-7-7 7 7 7',
  'sticker':'M3 3h18v10l-8 8H3ZM13 21v-8h8',
  'scan':'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  'book-open':'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6v15',
  'chevrons-up-down':'m7 9 5-5 5 5m-10 6 5 5 5-5',
  'chevron-left':'m15 5-7 7 7 7',
  'chevron-right':'m9 5 7 7-7 7',
  'chevron-down':'m5 9 7 7 7-7',
  'file-plus-2':'M4 2h10l6 6v14H4ZM14 2v6h6M8 14h8m-4-4v8',
  'undo-2':'M4 11h10a6 6 0 0 1 5 9M9 5l-6 6 6 6',
  'redo-2':'M20 11H10a6 6 0 0 0-5 9M15 5l6 6-6 6',
  'contrast':'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM12 2v20M9 3v18M6 5v14',
  'plus':'M3 12h18M12 3v18',
  'circle-plus':'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM7 12h10M12 7v10',
  'layers':'M2 8l10-6 10 6-10 6ZM2 12l10 6 10-6M2 16l10 6 10-6',
  'scaling':'M3 14v7h7M3 21 21 3M14 3h7v7',
  'rotate-cw':'M21 5v6h-6M21 11a9 9 0 1 0-3 8',
  'bring-to-front':'M3 3h12v12H3ZM15 9h6v12H9v-6',
  'paint-bucket':'m2 13 10-10 10 10-10 10ZM4 2l9 9M20 18v4',
  'trash-2':'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  'corner-down-left':'M20 4v11H3m6-6-6 6 6 6',
  'minus-circle':'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20ZM7 12h10'
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;

export function layout(tr,back) {
  return `<div class="tabletop">
  <div class="line bar">
    <h1><button type="button" data-act="go:${back}" aria-label="${tr('Zurück zur Ausstellung','Back to the exhibition')}">${icon('back')}<em>${tr('Stickerheft','Sticker book')}</em></button></h1>
    <div class="tools modes" role="group" aria-label="${tr('Ansicht','View')}">
      <button type="button" class="stick" aria-pressed="true">${icon('sticker')}${tr('kleben','stick')}</button>
      <button type="button" class="find" aria-pressed="false">${icon('scan')}${tr('finden','find')}</button>
      <button type="button" class="read" aria-pressed="false">${icon('book-open')}${tr('blättern','browse')}</button>
    </div>
  </div>
  <div class="smallnote capacity" role="status" hidden></div>
  <div class="line toolbar">
    <div class="tools">
      <button type="button" class="link origin finding" aria-label="${tr('Zwischen Heft und Philipps Projektionen wechseln','Switch between the book and Philipp’s projections')}" title="${tr('Heft oder Originale','Book or originals')}"><span>${tr('Heft','Book')}</span>${icon('chevrons-up-down')}</button>
      <button type="button" class="tool prev" aria-label="${tr('Zurückblättern','Previous page')}" title="${tr('Zurückblättern','Previous page')}">${icon('chevron-left')}</button>
      <span class="counter" aria-live="polite"></span>
      <button type="button" class="tool next" aria-label="${tr('Weiterblättern','Next page')}" title="${tr('Weiterblättern','Next page')}">${icon('chevron-right')}</button>
      <button type="button" class="tool new sticking" aria-label="${tr('Leeres Blatt hinzufügen','Add a blank sheet')}" title="${tr('Leeres Blatt','Blank sheet')}">${icon('file-plus-2')}</button>
    </div>
    <div class="tools">
      <button type="button" class="tool undo" aria-label="${tr('Rückgängig','Undo')}" title="${tr('Rückgängig','Undo')}">${icon('undo-2')}</button>
      <button type="button" class="tool redo" aria-label="${tr('Wiederholen','Redo')}" title="${tr('Wiederholen','Redo')}">${icon('redo-2')}</button>
      <span class="sep"></span>
      <button type="button" class="tool flip" aria-label="${tr('Ganzes Bild invertieren','Invert the entire image')}" title="${tr('Ganzes Bild umkehren','Invert the entire image')}">${icon('contrast')}</button>
    </div>
  </div>
  <div class="book">
    <button type="button" class="leaf verso reading"><canvas width="864" height="1152" aria-hidden="true"></canvas></button>
    <button type="button" class="leaf recto reading"><canvas width="864" height="1152" aria-hidden="true"></canvas><span class="blank">${icon('plus')}${tr('weiterkleben','keep sticking')}</span></button>
    <div class="page palette sticking">
      <div class="line palette-top">
        <span class="sub">${tr('Sticker','Stickers')}</span>
        <button type="button" class="mobile expand" aria-expanded="false" aria-label="${tr('Alle 49 Sticker anzeigen','Show all 49 stickers')}"><span>${tr('Alle 49','All 49')}</span>${icon('chevron-down')}</button>
        <div class="ink" role="group" aria-label="${tr('Farbe des nächsten Stickers','Next sticker colour')}">
          <button type="button" class="dark" aria-label="${tr('Schwarze Sticker','Black stickers')}" title="${tr('Schwarz','Black')}" aria-pressed="true"><span class="swatch black"></span></button>
          <button type="button" class="light" aria-label="${tr('Weiße Sticker','White stickers')}" title="${tr('Weiß','White')}" aria-pressed="false"><span class="swatch white"></span></button>
        </div>
      </div>
      <div class="library" role="group" aria-label="${tr('Die 49 Schatten zum Aufkleben','49 shadow stickers')}"></div>
      <div class="line small palette-base"><span>01</span><span>49</span></div>
    </div>
    <div class="page right">
      <button type="button" class="art" aria-label="${tr('Sticker auf dem Blatt bewegen','Move stickers on the sheet')}" aria-describedby="heft-keys">
        <canvas width="864" height="1152" class="surface" role="img" aria-label="${tr('Dein Blatt in Schwarz und Weiß','Your sheet in black and white')}"></canvas>
        <span class="target" hidden></span>
      </button>
    </div>
    <div class="page finder finding">
      <button type="button" class="proof" aria-label="${tr('Ausschnitt behalten','Keep this detail')}"><canvas class="result" width="512" height="512" role="img" aria-label="${tr('Gedrehter Ausschnitt','Rotated detail')}"></canvas></button>
      <button type="button" class="words">
        <span class="add">${icon('circle-plus')}</span>
        <span class="combine" hidden>${icon('layers')}</span>
        <span class="word" lang="de"></span>
      </button>
    </div>
    <div class="fold" aria-hidden="true"><i style="top:14%"></i><i style="top:21%"></i><i style="top:28%"></i><i style="top:72%"></i><i style="top:79%"></i><i style="top:86%"></i></div>
  </div>
  <div class="beneath reading">
    <div class="line"><span class="smallnote leftnote"></span><button type="button" class="seekleft">${icon('scan')}${tr('finden','find')}</button></div>
    <div class="line"><span class="smallnote rightnote"></span><button type="button" class="seekright">${icon('scan')}${tr('finden','find')}</button></div>
  </div>
  <div class="sliders">
    <label>${icon('scaling')}<input aria-label="${tr('Größe','Size')}" class="size" type="range" min="7" max="135" value="44"><output class="pct">44%</output></label>
    <label>${icon('rotate-cw')}<input aria-label="${tr('Drehung','Rotation')}" class="angle" type="range" min="-180" max="180" value="0"><output class="deg">0°</output></label>
    <div class="tools edit sticking">
      <button type="button" class="tool cycle" aria-label="${tr('Anderen Sticker auswählen','Select another sticker')}" title="${tr('Sticker wechseln','Select next sticker')}">${icon('layers')}</button>
      <button type="button" class="tool top" aria-label="${tr('Sticker nach vorn holen','Bring sticker to front')}" title="${tr('Nach vorn','Bring to front')}">${icon('bring-to-front')}</button>
      <button type="button" class="tool dye" aria-label="${tr('Nur diesen Sticker umfärben','Invert only this sticker')}" title="${tr('Sticker umkehren','Invert sticker')}">${icon('paint-bucket')}</button>
      <button type="button" class="tool del" aria-label="${tr('Sticker abziehen','Remove sticker')}" title="${tr('Abziehen','Remove')}">${icon('trash-2')}</button>
    </div>
  </div>
  <div class="line edition sticking">
    <span class="smallnote">${tr('nur in diesem Browser','only in this browser')}</span>
    <button class="leave" type="button">${tr('da lassen.','leave a page.')}${icon('corner-down-left')}</button>
  </div>
  <div class="reading">
    <div class="lineage" role="group" aria-label="${tr('Herkunft der Ausschnitte','Detail sources')}"></div>
    <div class="line edition"><span class="fine"><em>${tr('da gelassen.','left here.')}</em></span><span class="smallnote">${tr('nur in diesem Browser','only in this browser')}</span></div>
    <div class="shelf" role="group" aria-label="${tr('Seiten im Heft','Book pages')}"></div>
    <button class="erase" type="button" hidden>${tr('Eigene Seiten löschen','Delete my pages')}</button>
  </div>
  <div class="reference finding" hidden>
    <div class="line stripline"><span class="fine">Philipp</span></div>
    <div class="strip archive" role="group" aria-label="${tr('Die sieben Originale dieser Anordnung','Seven originals from this arrangement')}"></div>
  </div>
  <div class="binding" hidden>
    <div class="line stripline"><span class="fine"><em>${tr('Du','You')}</em></span>
    <div class="tools"><button type="button" class="tool unpick" aria-label="${tr('Fund herausnehmen','Remove a detail')}" title="${tr('Fund herausnehmen','Remove a detail')}">${icon('minus-circle')}</button></div></div>
    <div class="strip own" role="group" aria-label="${tr('Deine sieben Funde','Your seven selections')}"></div>
  </div>
  <span id="heft-keys" class="notice">${tr('Wähle einen Sticker. Verschiebe ihn oder den Sucher mit den Pfeiltasten. Die Regler ändern Größe und Winkel. Eingabe wechselt den Sticker oder behält den Ausschnitt.','Choose a sticker. Arrow keys move the sticker or viewfinder. Sliders adjust size and angle. Enter cycles stickers or keeps a detail.')}</span>
  <span class="notice message" role="status" aria-live="polite"></span>
</div>`;
}
