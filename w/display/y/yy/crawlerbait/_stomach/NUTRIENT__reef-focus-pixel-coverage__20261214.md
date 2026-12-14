# Crawlerbait · Die ganze Reef-Geometrie im groben Raster

status: OPEN
owner: crawlerbait
source: Ink Studio pixel-coverage comparison and Crawlerbait renderer reading, 2026-12-14
scope: intake only; no renderer, growth law, Tide or publication change

## Invariante

Die gesamte am Tide-Cut gewachsene Geometrie bleibt aus jeder Entfernung vorhanden. Schärfe zeigt die Makroebene des Witness; Unschärfe darf einen Ast optisch zurücknehmen, aber weder Geometrie entfernen noch beim Näherkommen neu erzeugen. Pfade, Adressen, Wachstum, Farbregeln und absichtliche Öffnungen bleiben gleich.

## Belegt und offen

- Der [geprüfte Crawlerbait-Renderpfad](https://github.com/self-similar-systems/cambium/blob/7298f98aaa1b2473f242889578c9e053ff691331/w/display/y/yy/crawlerbait/z/render.js#L1140-L1180) zeichnet Stämme und Äste als instanzierte, an der Seite weich auslaufende Dreiecksstreifen, nicht als Splats. Der scharfe Puffer läuft in voller Auflösung, der weiche in halber Breite und Höhe. Das sind ein Viertel der **Pixel des weichen Puffers**, kein Beleg für ein Viertel der Framezeit. Geometrieverarbeitung, scharfer Pass, Mischpass und möglicher Mehraufwand für flächengewichtete Abdeckung sind getrennt zu messen.
- Aus [Ink Studios Coverage-Filterung](https://github.com/siliconjungle/shapeshift-labs-ink-studio/blob/33b7fbe0971fc57982abc59318156e38bba6a4d4/docs/texel-coverage.md#filter-coverage-before-palette-lookup) übernehmen wir als Hypothese die **Abdeckung der Pixelfläche vor dem Blur**, nicht den opaken Continuous-Splat-Renderer oder ein geometrisches LOD. Wird ein dünner Ast auf dem groben Raster gar nicht getroffen, kann nachträgliche Unschärfe ihn nicht wiederherstellen.
- Zweite, unabhängige Hypothese: Komplementär gewichtete Schärfe- und Unschärfeanteile können beim Over-Compositing in der Mitte dunkler werden, auch wenn beide Puffer den Ast enthalten. Im isolierten Modell ergibt sich für Basisalpha 0,96 bei halber Gewichtung 0,7296 statt 0,96; kein gemessener Fehler am echten Reef. Ein pauschales Addieren beider Puffer ist kein Ersatz, da dort auch andere überlagerte Beiträge liegen.
- Synthetische Kontrolle, keine WebGL-Messung: Ein vertikaler Streifen von 1,4 Vollauflösungspixeln Breite fiel bei 76/256 Subpixelpositionen im Halbgrößenmodell komplett aus, im Vollgrößenmodell bei 0/256. Weder Live-Defekt noch Bildqualität oder Geschwindigkeit am Zielgerät sind damit nachgewiesen.

## Kleinster nächster Witness

1. Einen öffentlichen, eingefrorenen Tide-Cut mit der **ganzen Reef** zweimal unter derselben Kamerafahrt aufnehmen. Dazu einmal bei fester Kamera den Fokus über einen dünnen Ast und einen breiten Stamm ziehen. Einen nahen offenen Astspalt als Negativkontrolle behalten. Tide-Cut, Viewport/DPR, WebGL-Pfad, Stem-/Room-Eingaben und Witness-Fokus festhalten.
2. Scharfen Puffer, weichen Puffer und Composite getrennt betrachten. Verschwindet der Ast schon im Soft-Puffer, erst nur dessen Abtastung unterscheiden: höher aufgelöste Referenz bei gleicher Unschärfe in Ausgabepixeln, danach flächengewichtete Abdeckung im groben Puffer. Ist der Ast in beiden Puffern da und wird nur das Composite beim Fokuswechsel blass, zuerst die Mischung untersuchen. Ohne reproduzierten Bruch keine Änderung erzwingen.
3. Ganzen Reef plus einen diagnostischen Ausschnitt vergleichen: keine verlorenen Äste oder Pop-ins, offene Gabel bleibt offen, nahe Kante lesbar, Unschärfe bleibt ein zuverlässiges Witness-Signal. CPU/GPU-Framezeit und Pufferkosten separat messen. Aufnahme sagt nichts über Assimilation, Merge oder Deployment aus.
