# TET Runner on Display

## First visit

Open `#main:w@organism%3Atet` with no editor draft to explore the CMRL T₄. A visit with an existing user draft restores the editor. The CMRL button returns to the atlas. Kairos remains an explicit example. Entering the atlas reads historical recordings only. Starting a program remains a user action and uses the current zero-birth runtime. Archived recordings and source retain their original release identity and bytes; they are not silently migrated. Kairos opens the necessary relations explicitly.

The four choices in each CMRL word resolve through the bundled 4-4 mesh. At 126 junctions the left and right halves represent the two separate recorded paths. Four corners carry one path each. Each half displays ten T₂ measurements. The table order for M, R and L is provisional. The site uses TET's C ordering. Select a path to inspect the original k/n recording and its source, or open its independent T₄ address probe. The control and difference views compare against separate no-act measurements. The 256 molecules have no coupled simulation on arrival.

The atlas sends the site field a mesh, paths and samples. Drawing, hit testing and the optional miniature offsets share the existing Display projection. CMRL ships no second viewport or executable replay page. Export the recorded data again from the pinned offline HTML with Python 3.12 from the repository root.

```sh
python3 w/display/y/yw/tet/cmrl-export.py TET-CMRL-T4.html w/display/w/wy/tet-web/cmrl.json.gz
node --test w/display/y/yw/tet/*.test.mjs
```

The exporter checks the input digest. Verify the unpacked content when comparing gzip implementations. The repository pins the published bytes in VERSION.json. Restore the package, its version, the TET projection and the site witness together on rollback.

## Lens and Compass

Drag the shared glass drop onto a molecule and release it. In Orte each half of a shared circle is a separate target. In Moleküle each miniature is a target. The drop follows the same path through a view change. The T₂ inside it uses the atlas camera, clock, environment, channel, plane and control setting. It reads ten measurements from the current recording. The inspector keeps its own selection.

To compare two paths, select 163 at site 90 and move the drop to 172. Step from tick 04 to 05. The inspector still reads 163 while the drop reads 172. Open Kairos to release the contacts.

Run both render paths against the served Display artifact with Playwright. The optional second argument is a Chromium executable.

```sh
node w/display/y/yw/tet/test-lens.cjs http://127.0.0.1:8769/
TET_CANVAS_2D=1 node w/display/y/yw/tet/test-lens.cjs http://127.0.0.1:8769/
```

## Runtime and editor

The canonical Drive Runner shell, styling, TETRA codec, mesh catalogue and rhythm editor come from its verified mirror `9377077`. The WASM interpreter uses shared TET runtime `115dd87`; Browser Runner transport policy remains pinned to TET `986f6fd4`. This Display port does not replace the Drive Runner or its native implementation.

- Only the existing Siteholon layer draws T kernels. It uses Display's current model, view, projection, and global Compass. The Runner supplies snapshot/plane/selected location, never a second viewpoint.
- The Worker uses a fresh virtual filesystem per run and the default `.tetra` output pipeline. Native named `.tetras` transport and `--no-flush` are not exposed here.
- Start performs the Drive Runner's bounded measurement preparation and collects complete native traces in a dedicated local worker. Its playhead can address those exact ticks. There is no progressive analysis during a running WASM job; Stop terminates the worker.
- Programs up to 4 MiB share the canonical Runner budget. More than 24 top-level bodies run without automatic per-body captures; authored outputs remain available. Trace output and elapsed time remain bounded to 96 MiB and 180 s.
- Opening a TETRA v3 trace requires no program run. T ranks 1–8 share the Siteholon viewport; other supported native shapes retain the trace, inspector and timeline, but are not rendered as tetrahedra. No flattening or false shape.
- Both A/B and A−B use one specimen viewport at a common native tick. Vortex modes draw in that same Siteholon frame; orbit axes are the canonical C3 transforms.
- GIF is encoded locally from the interpreter's 24 Hz RGB frames. It retains native size, applies a palette only where necessary and is not the desktop FFmpeg Lanczos output. Native WAV/TETRA remain downloadable. Browser input supports opaque still PNG/JPEG/WebP (staged as PPM), native PPM, WAV and TETRA; transparent inputs and animated GIF input are not supported. No remote conversion.
- Desktop-only cascade inspection, impulse injection and standalone HTML replay are not part of this port. Neither the live deployment nor Drive is modified by building this branch.

`node --test w/display/y/yw/tet/*.test.mjs` exercises the browser WASI job, native T.Ruf trace, measurements, media encoder and compass-relative geometry. For interactive integration build Display with `python3 y/site-public.py --artifact /tmp/tet-site`; serve the artifact and run `node w/display/y/yw/tet/test-browser.cjs http://127.0.0.1:8769/` with Playwright available (optional Chromium executable as second argument).

## Birth on zero and live Pong

Fresh crystals start with both gate planes at zero. Explicitly open legacy bodies where intended, e.g. `* ^1°0!` at T1, `*.*.* ^1°0!` at T3; old stored `.tetra` gates are absolute and must not be silently remapped. User drafts are never modified automatically. The `WASM` label is derived from the bundled VERSION.json.

Select Pong to run the shared canonical Svea guest in the same WASI runtime; each world stimulus carries only the flow value plane, with both gate planes zero. `Reverse controls` changes world feedback at the next live tick of the same instance, not a replay or new training run. JSPI support is required. Switching away stops the worker. The site still uses its shared Compass and current navigation geometry.

`node w/display/y/yw/tet/test-birth-pong.cjs http://127.0.0.1:8769/` checks actual served WASM bytes, zero/open native values and live control reversal. Set `TET_CANVAS_2D=1` to exercise the supported Canvas2D fallback. The archived Tafel remains a historical recording, not an assertion of zero-birth replay identity.
