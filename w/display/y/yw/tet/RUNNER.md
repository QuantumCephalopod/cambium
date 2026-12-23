# TET Runner on Display

The canonical Drive Runner shell, styling, TETRA codec, mesh catalogue and rhythm editor come from its verified mirror `9377077`. The WASM interpreter uses shared TET runtime `ba3d6eae`; Browser Runner transport policy remains pinned to TET `986f6fd4`. This Display port does not replace the Drive Runner or its native implementation.

- Only the existing Siteholon layer draws T kernels. It uses Display's current model, view, projection, and global Compass. The Runner supplies snapshot/plane/selected location, never a second viewpoint.
- The Worker uses a fresh virtual filesystem per run and the default `.tetra` output pipeline. Native named `.tetras` transport and `--no-flush` are not exposed here.
- Start performs the Drive Runner's bounded measurement preparation and collects complete native traces in a dedicated local worker. Its playhead can address those exact ticks. There is no progressive analysis during a running WASM job; Stop terminates the worker.
- Programs up to 4 MiB share the canonical Runner budget. More than 24 top-level bodies run without automatic per-body captures; authored outputs remain available. Trace output and elapsed time remain bounded to 96 MiB and 180 s.
- Opening a TETRA v3 trace requires no program run. T ranks 1–8 share the Siteholon viewport; other supported native shapes retain the trace, inspector and timeline, but are not rendered as tetrahedra. No flattening or false shape.
- Both A/B and A−B use one specimen viewport at a common native tick. Vortex modes draw in that same Siteholon frame; orbit axes are the canonical C3 transforms.
- GIF is encoded locally from the interpreter's 24 Hz RGB frames. It retains native size, applies a palette only where necessary and is not the desktop FFmpeg Lanczos output. Native WAV/TETRA remain downloadable. Browser input supports opaque still PNG/JPEG/WebP (staged as PPM), native PPM, WAV and TETRA; transparent inputs and animated GIF input are not supported. No remote conversion.
- Desktop-only cascade inspection, impulse injection and standalone HTML replay are not part of this port. Neither the live deployment nor Drive is modified by building this branch.

`node --test w/display/y/yw/tet/*.test.mjs` exercises the browser WASI job, native T.Ruf trace, measurements, media encoder and compass-relative geometry. For interactive integration build Display with `python3 y/site-public.py --artifact /tmp/tet-site`; serve the artifact and run `node w/display/y/yw/tet/test-browser.cjs http://127.0.0.1:8769/` with Playwright available (optional Chromium executable as second argument).
