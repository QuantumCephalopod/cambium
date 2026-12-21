/* Non-Cartesian WebGL2 phase-current overlay for tet-runner (4 zero-heuristic manual modes):
 *   1. Partikel — 4-byte Uint32 L1-cache swarm (u:10b | v:10b | s:12b = 40 KB / 10k)
 *   2. Band     — Analytical fiber-optic edge quads (0 particles, 1 Float32 phase / edge)
 *   3. Orbits   — Exact C3-orbit chiral DFT glyphs (11 rings = 1 Wirbelbyte in T3)
 *   4. Feld     — Analytical barycentric complex wave-field shader (1 instanced tri / face) */
'use strict';
import { TET } from './runner-format.mjs';
export function createVortex() {
  const { sin, cos, hypot, min, max, abs, exp, log10, log1p, round, random, PI } = Math;
  const TAU = 2 * PI;
  const MAX_PARTICLES = 10000;
  const MAX_VERTS = 1024;
  const MAX_EDGES = 640;
  const MAX_FACES = 480;
  const MAX_RING_DOTS = 2200;
  const INV_SIN120 = 1 / 0.86602540378;
  const C3_R = -0.5;
  const C3_I = 0.86602540378;

  let active = false;
  let mode = 'particles';  // 'particles' | 'band' | 'orbits' | 'feld'
  let orbitAxis = 'w';     // 'w' | 'x' | 'y' | 'z' observation axis
  let gridOpacity = 0.22;  // dims background #space canvas while Vortex is active
  let hudCollapsed = false;
  let lastNow = 0;
  let simTime = 0;
  let flowSpeed = 1.0;
  let quantum = 0.02;
  let autoQuantum = true;

  let hud = null;
  let hudBody = null;
  let hudMinBtn = null;
  let hudQSlider = null;
  let hudQVal = null;
  let hudCount = null;
  let hudSpeedVal = null;
  let hudGridVal = null;
  let hudAutoBtn = null;
  let hudAxisRow = null;
  let modeButtons = {};
  let axisButtons = {};

  const tmpCam = [0, 0, 0, 0];

  function fmtNum(v) {
    if (!Number.isFinite(v) || v <= 0) return '0';
    if (v >= 1) return v.toFixed(2).replace('.', ',');
    if (v >= 0.01) return v.toFixed(3).replace('.', ',');
    return v.toExponential(1).replace('.', ',');
  }

  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    return (n / 1024).toFixed(1).replace('.', ',') + ' KB';
  }

  function makeLayer(id) {
    return {
      id,
      canvas: null,
      target: null,
      gl: null,
      lnProg: null, ptProg: null, bandProg: null, feldProg: null, ringProg: null,
      packBuf: null, edgePackBuf: null, edgePhiBuf: null, edgeMetaBuf: null,
      facePackBuf: null, ringPosBuf: null, ringColBuf: null, vertTex: null,
      lnLoc: null, ptLoc: null, bandLoc: null, feldLoc: null, ringLoc: null,
      // Mode 1: 4 bytes/particle (40 KB total)
      pState: new Uint32Array(MAX_PARTICLES),
      aliveCount: 0,
      // Mode 2: Analytical fiber-optic edges
      edgePack: new Uint32Array(MAX_EDGES),
      edgePhi: new Float32Array(MAX_EDGES),
      edgeMeta: new Float32Array(MAX_EDGES * 2),
      edgeCount: 0,
      edgeDirty: true,
      // Mode 3: Exact C3 orbits [[a,b,c], ...]
      orbits: [],
      orbitPhase: null,
      // Mode 4: Barycentric faces (a:10b | b:10b | c:10b)
      facePack: new Uint32Array(MAX_FACES),
      faceCount: 0,
      faceDirty: true,
      // Shared compact GPU vertex lookup table
      vertTexData: new Float32Array(MAX_VERTS * 4),
      ringPos: new Float32Array(MAX_RING_DOTS * 2),
      ringCol: new Float32Array(MAX_RING_DOTS * 4),
      cacheKey: '',
      localToSite: [],
      adj: [],
      smoothRe: null, smoothIm: null, sMag: null, sAng: null, deficit: null,
      autoDone: false,
      failed: false,
      rng: 0x9e3779b9,
    };
  }

  const layers = { A: makeLayer('spaceFX'), B: makeLayer('spaceBFX') };

  function nextRand(layer) {
    let x = layer.rng | 0;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    layer.rng = x;
    return (x >>> 0) / 4294967296;
  }

  function applyGridOpacity() {
    for (const layer of [layers.A, layers.B]) {
      if (layer.target) {
        layer.target.style.opacity = active ? String(gridOpacity) : '';
      }
    }
  }

  function ensureHUD(targetCanvas) {
    if (typeof document === 'undefined' || !targetCanvas) return;
    if (!hud) {
      const parent = targetCanvas.parentElement;
      if (!parent) return;
      const box = document.createElement('div');
      box.id = 'vortexHUD';
      box.hidden = !active;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', 'Partikel-Phasenströme');
      box.style.cssText = [
        'position:absolute', 'right:12px', 'bottom:44px', 'z-index:3',
        'display:flex', 'flex-direction:column', 'gap:6px',
        'min-width:210px', 'padding:7px 9px', 'border-radius:10px',
        'background:rgba(12,20,18,0.86)', 'backdrop-filter:blur(10px)',
        'border:1px solid rgba(98,182,148,0.28)', 'color:#efe8d8',
        'font:11px/1.25 ui-monospace,SFMono-Regular,Menlo,monospace',
        'box-shadow:0 8px 24px rgba(0,0,0,0.45)', 'pointer-events:auto',
      ].join(';');

      // Always-visible compact header with live count + minimize/expand button
      const hdr = document.createElement('div');
      hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px';
      const count = document.createElement('span');
      count.id = 'vxCount';
      count.style.cssText = 'color:#3ee6b8;white-space:nowrap;font-weight:600';
      count.textContent = '0 ● · 0 B';
      const minBtn = document.createElement('button');
      minBtn.type = 'button';
      minBtn.textContent = '–';
      minBtn.title = 'Einklappen / Ausklappen';
      minBtn.setAttribute('aria-label', 'HUD einklappen');
      minBtn.style.cssText = [
        'width:20px', 'height:20px', 'padding:0', 'border-radius:5px',
        'background:rgba(255,255,255,0.06)', 'color:#efe8d8',
        'border:1px solid rgba(255,255,255,0.16)', 'cursor:pointer',
        'font:700 13px/1 monospace',
      ].join(';');
      hdr.append(count, minBtn);

      // Collapsible body
      const body = document.createElement('div');
      body.style.cssText = 'display:flex;flex-direction:column;gap:5px';

      // 4 manual mode buttons (zero heuristics)
      const row0 = document.createElement('div');
      row0.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:3px';
      const defs = [
        ['particles', 'Part.', '4-Byte-Int-Schwarm (1 Uint32 / Partikel, L1-Cache)', '#3ee6b8', 'rgba(62,230,184,0.22)'],
        ['band', 'Band', 'Analytisches Glasfaser-Kantenband (0 Partikel im RAM)', '#f6a54b', 'rgba(246,165,75,0.22)'],
        ['orbits', 'Orbit', 'C3-Orbit-Chiralitäts-Glyphen (Wirbelbyte-Ringe)', '#fde07a', 'rgba(253,224,122,0.20)'],
        ['feld', 'Feld', 'Baryzentrisches Wellen- & Interferenzfeld', '#a78bfa', 'rgba(167,139,250,0.22)'],
      ];
      for (const [key, label, titleTxt, fg, bg] of defs) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = titleTxt;
        b.dataset.mode = key;
        b.dataset.fg = fg;
        b.dataset.bg = bg;
        b.style.cssText = 'padding:3px 4px;font-size:10.2px;border-radius:5px;cursor:pointer;font-weight:600';
        b.onclick = () => { mode = key; syncMode(); };
        modeButtons[key] = b;
        row0.appendChild(b);
      }

      // 1 ● = n |ψ| quantum slider
      const row1 = document.createElement('div');
      row1.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px';
      const title = document.createElement('span');
      title.innerHTML = '1 ● = <b id="vxQVal">0,020</b> |ψ|';
      const autoBtn = document.createElement('button');
      autoBtn.type = 'button';
      autoBtn.textContent = 'Auto';
      autoBtn.style.cssText = 'padding:1px 6px;font-size:10px;border-radius:5px;cursor:pointer';
      row1.append(title, autoBtn);

      const qSlider = document.createElement('input');
      qSlider.type = 'range'; qSlider.min = '-4'; qSlider.max = '1'; qSlider.step = '0.02';
      qSlider.value = String(log10(quantum));
      qSlider.style.cssText = 'width:100%;accent-color:#3ee6b8;cursor:pointer';
      qSlider.title = '1 Partikel / Perle entspricht n Betrag (logarithmisch)';

      // Tick-locked speed slider
      const row3 = document.createElement('div');
      row3.style.cssText = 'display:flex;align-items:center;gap:6px;color:#98aba2';
      const sLbl = document.createElement('span');
      sLbl.textContent = 'Takt'; sLbl.style.minWidth = '30px';
      const sSlider = document.createElement('input');
      sSlider.type = 'range'; sSlider.min = '0.2'; sSlider.max = '3.0'; sSlider.step = '0.1';
      sSlider.value = String(flowSpeed);
      sSlider.title = 'Multiplikator relativ zum Tickspeed · 1,0× = 1 Kante / Tick';
      sSlider.style.cssText = 'flex:1;accent-color:#f6a54b;cursor:pointer';
      const sVal = document.createElement('span');
      sVal.style.cssText = 'min-width:30px;text-align:right';
      sVal.textContent = flowSpeed.toFixed(1).replace('.', ',') + '×';
      row3.append(sLbl, sSlider, sVal);

      // Background grid dimmer (0% = completely off, clicks still work!)
      const row4 = document.createElement('div');
      row4.style.cssText = 'display:flex;align-items:center;gap:6px;color:#98aba2';
      const gLbl = document.createElement('span');
      gLbl.textContent = 'Grid'; gLbl.style.minWidth = '30px';
      const gSlider = document.createElement('input');
      gSlider.type = 'range'; gSlider.min = '0'; gSlider.max = '1'; gSlider.step = '0.05';
      gSlider.value = String(gridOpacity);
      gSlider.title = 'Hintergrund-Gitter dimmen oder ausblenden (0% = aus, Klicks bleiben aktiv)';
      gSlider.style.cssText = 'flex:1;accent-color:#a78bfa;cursor:pointer';
      const gVal = document.createElement('span');
      gVal.style.cssText = 'min-width:30px;text-align:right';
      gVal.textContent = round(gridOpacity * 100) + '%';
      row4.append(gLbl, gSlider, gVal);

      // Observation axis selector (visible in Orbit mode)
      const axisRow = document.createElement('div');
      axisRow.style.cssText = 'display:none;align-items:center;gap:4px;color:#98aba2';
      const axLbl = document.createElement('span');
      axLbl.textContent = 'Achse'; axLbl.style.minWidth = '34px';
      const axGrid = document.createElement('div');
      axGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:3px;flex:1';
      for (const ax of ['w', 'x', 'y', 'z']) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = ax;
        b.title = 'C3-Beobachtungsachse durch Ecke ' + ax;
        b.style.cssText = 'padding:2px 4px;font-size:10.5px;border-radius:4px;cursor:pointer;font-weight:700';
        b.onclick = () => {
          orbitAxis = ax;
          layers.A.cacheKey = ''; layers.B.cacheKey = '';
          syncAxis();
        };
        axisButtons[ax] = b;
        axGrid.appendChild(b);
      }
      axisRow.append(axLbl, axGrid);

      body.append(row0, axisRow, row1, qSlider, row3, row4);
      box.append(hdr, body);
      parent.appendChild(box);

      hud = box; hudBody = body; hudMinBtn = minBtn; hudAxisRow = axisRow;
      hudQSlider = qSlider; hudQVal = title.querySelector('#vxQVal');
      hudCount = count; hudSpeedVal = sVal; hudGridVal = gVal; hudAutoBtn = autoBtn;

      const syncAxis = () => {
        for (const [ax, b] of Object.entries(axisButtons)) {
          const on = ax === orbitAxis;
          b.setAttribute('aria-pressed', String(on));
          b.style.background = on ? 'rgba(253,224,122,0.22)' : 'rgba(255,255,255,0.04)';
          b.style.color = on ? '#fde07a' : '#98aba2';
          b.style.border = on ? '1px solid #fde07a' : '1px solid rgba(255,255,255,0.12)';
        }
      };
      const syncMode = () => {
        for (const [key, b] of Object.entries(modeButtons)) {
          const on = key === mode;
          b.setAttribute('aria-pressed', String(on));
          b.style.background = on ? b.dataset.bg : 'rgba(255,255,255,0.04)';
          b.style.color = on ? b.dataset.fg : '#98aba2';
          b.style.border = on ? '1px solid ' + b.dataset.fg : '1px solid rgba(255,255,255,0.10)';
        }
        hudAxisRow.style.display = mode === 'orbits' ? 'flex' : 'none';
      };
      const syncAuto = () => {
        hudAutoBtn.style.background = autoQuantum ? 'rgba(62,230,184,0.22)' : 'rgba(255,255,255,0.05)';
        hudAutoBtn.style.color = autoQuantum ? '#3ee6b8' : '#98aba2';
        hudAutoBtn.style.border = autoQuantum ? '1px solid rgba(62,230,184,0.55)' : '1px solid rgba(255,255,255,0.16)';
      };
      syncMode(); syncAxis(); syncAuto();

      minBtn.onclick = () => {
        hudCollapsed = !hudCollapsed;
        hudBody.hidden = hudCollapsed;
        hudBody.style.display = hudCollapsed ? 'none' : 'flex';
        box.style.minWidth = hudCollapsed ? 'auto' : '210px';
        minBtn.textContent = hudCollapsed ? '+' : '–';
      };
      qSlider.oninput = () => {
        autoQuantum = false;
        quantum = Math.pow(10, parseFloat(qSlider.value));
        hudQVal.textContent = fmtNum(quantum);
        syncAuto();
      };
      autoBtn.onclick = () => {
        autoQuantum = true;
        layers.A.autoDone = false; layers.B.autoDone = false;
        syncAuto();
      };
      sSlider.oninput = () => {
        flowSpeed = parseFloat(sSlider.value);
        hudSpeedVal.textContent = flowSpeed.toFixed(1).replace('.', ',') + '×';
      };
      gSlider.oninput = () => {
        gridOpacity = parseFloat(gSlider.value);
        hudGridVal.textContent = round(gridOpacity * 100) + '%';
        applyGridOpacity();
      };
    }
    hud.hidden = !active;
  }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function makeProg(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  const GLSL_COMMON = `
    vec3 phaseRGB(float theta) {
      float t = fract(theta / 6.2831853);
      vec3 c0 = vec3(0.243, 0.902, 0.722);
      vec3 c1 = vec3(0.965, 0.647, 0.294);
      vec3 c2 = vec3(0.655, 0.545, 0.980);
      if (t < 0.3333333) return mix(c0, c1, t * 3.0);
      if (t < 0.6666667) return mix(c1, c2, (t - 0.3333333) * 3.0);
      return mix(c2, c0, (t - 0.6666667) * 3.0);
    }
    float hash1(uint n) {
      n = (n ^ 61u) ^ (n >> 16u);
      n *= 9u;
      n = n ^ (n >> 4u);
      n *= 0x27d4eb2du;
      n = n ^ (n >> 15u);
      return float(n) * (1.0 / 4294967296.0);
    }
  `;

  function ensureGL(layer, targetCanvas) {
    if (layer.failed || !targetCanvas || typeof document === 'undefined') return false;
    if (!layer.canvas) {
      const parent = targetCanvas.parentElement;
      if (!parent) return false;
      const cv = document.createElement('canvas');
      cv.id = layer.id;
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:absolute;pointer-events:none;z-index:1;top:0;left:0;background:transparent';
      parent.insertBefore(cv, targetCanvas.nextSibling);
      layer.canvas = cv;
      try {
        const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
        if (!gl) { layer.failed = true; cv.remove(); return false; }

        // 1. Streamline shader (4-byte Uint32 particle)
        const lnProg = makeProg(
          gl,
          `#version 300 es
          precision highp float;
          in uint aPack;
          uniform highp sampler2D uVertTex;
          uniform float uTime, uRibbon, uTrailBase;
          uniform vec2 uAspect;
          out vec4 vColor;
          ${GLSL_COMMON}
          void main() {
            int u = int(aPack & 1023u);
            int v = int((aPack >> 10u) & 1023u);
            float tHead = float(aPack >> 20u) * (1.0 / 4095.0);
            vec4 vu = texelFetch(uVertTex, ivec2(u, 0), 0);
            vec4 vv = texelFetch(uVertTex, ivec2(v, 0), 0);
            uint id = uint(gl_InstanceID);
            float h1 = hash1(id) - 0.5;
            float h2 = hash1(id * 1664525u + 1013904223u) * 6.2831853;
            float jNorm = clamp(vu.w * vv.w * sin(vv.z - vu.z), -2.0, 2.0);
            float trailLen = min(tHead, min(0.30, uTrailBase + max(0.0, jNorm) * 0.14));
            float t = (gl_VertexID == 0) ? (tHead - trailLen) : tHead;
            vec2 dir = (vv.xy - vu.xy) * uAspect;
            vec2 perp = vec2(-dir.y, dir.x) / max(1e-4, length(dir)) / uAspect;
            vec2 pos = mix(vu.xy, vv.xy, t) + perp * (h1 * uRibbon * sin(h2 + uTime * 2.3 + t * 3.0));
            gl_Position = vec4(pos, 0.0, 1.0);
            float amp = max(vu.w, vv.w);
            float curGlow = min(1.0, max(0.0, jNorm) * 1.15);
            vec3 col = mix(phaseRGB(vu.z), phaseRGB(vv.z), t);
            float a = (gl_VertexID == 0) ? 0.0 : min(0.92, (0.14 + amp * 0.34 + curGlow * 0.44)) * 0.72;
            vColor = vec4(col * a, a);
          }`,
          `#version 300 es
          precision mediump float;
          in vec4 vColor; out vec4 outColor;
          void main() { outColor = vColor; }`
        );

        // 2. Particle head shader (4-byte Uint32 particle)
        const ptProg = makeProg(
          gl,
          `#version 300 es
          precision highp float;
          in uint aPack;
          uniform highp sampler2D uVertTex;
          uniform float uTime, uRibbon, uDpr;
          uniform vec2 uAspect;
          out vec4 vColor;
          ${GLSL_COMMON}
          void main() {
            int u = int(aPack & 1023u);
            int v = int((aPack >> 10u) & 1023u);
            float t = float(aPack >> 20u) * (1.0 / 4095.0);
            vec4 vu = texelFetch(uVertTex, ivec2(u, 0), 0);
            vec4 vv = texelFetch(uVertTex, ivec2(v, 0), 0);
            uint id = uint(gl_InstanceID);
            float h1 = hash1(id) - 0.5;
            float h2 = hash1(id * 1664525u + 1013904223u) * 6.2831853;
            vec2 dir = (vv.xy - vu.xy) * uAspect;
            vec2 perp = vec2(-dir.y, dir.x) / max(1e-4, length(dir)) / uAspect;
            gl_Position = vec4(mix(vu.xy, vv.xy, t) + perp * (h1 * uRibbon * sin(h2 + uTime * 2.3 + t * 3.0)), 0.0, 1.0);
            float jNorm = clamp(vu.w * vv.w * sin(vv.z - vu.z), -2.0, 2.0);
            float amp = max(vu.w, vv.w);
            float curGlow = min(1.0, max(0.0, jNorm) * 1.15);
            gl_PointSize = clamp((4.2 + curGlow * 7.2 + amp * 3.8) * uDpr, 1.0, 64.0);
            vColor = vec4(mix(phaseRGB(vu.z), phaseRGB(vv.z), t), min(0.95, 0.16 + amp * 0.36 + curGlow * 0.44));
          }`,
          `#version 300 es
          precision mediump float;
          in vec4 vColor; out vec4 outColor;
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float r2 = dot(d, d) * 4.0;
            if (r2 > 1.0) discard;
            float glow = exp(-r2 * 3.0);
            float core = exp(-r2 * 11.0) * 0.9;
            float a = (glow * 0.68 + core) * vColor.a;
            outColor = vec4(vColor.rgb * a + vec3(core * vColor.a * 0.22), a);
          }`
        );

        // 3. Analytical Fiber-Optic Band shader
        const bandProg = makeProg(
          gl,
          `#version 300 es
          precision highp float;
          in uint aEdge; in float aPhi; in vec2 aMeta;
          uniform highp sampler2D uVertTex;
          uniform float uHalfW; uniform vec2 uAspect;
          out float vS, vAcross, vAngU, vAngV, vAmp, vPhi, vBeads, vCur;
          void main() {
            vec4 vu = texelFetch(uVertTex, ivec2(int(aEdge & 1023u), 0), 0);
            vec4 vv = texelFetch(uVertTex, ivec2(int((aEdge >> 10u) & 1023u), 0), 0);
            float s = float(gl_VertexID & 1);
            float across = (gl_VertexID >= 2) ? 1.0 : -1.0;
            vec2 dir = (vv.xy - vu.xy) * uAspect;
            vec2 perp = vec2(-dir.y, dir.x) / max(1e-4, length(dir)) / uAspect;
            float amp = max(vu.w, vv.w);
            gl_Position = vec4(mix(vu.xy, vv.xy, s) + perp * (across * uHalfW * (0.65 + amp * 0.7)), 0.0, 1.0);
            vS = s; vAcross = across; vAngU = vu.z; vAngV = vv.z;
            vAmp = amp; vPhi = aPhi; vBeads = aMeta.x; vCur = aMeta.y;
          }`,
          `#version 300 es
          precision mediump float;
          in float vS, vAcross, vAngU, vAngV, vAmp, vPhi, vBeads, vCur;
          out vec4 outColor;
          ${GLSL_COMMON}
          void main() {
            if (vAmp < 1e-4) discard;
            float core = exp(-vAcross * vAcross * 4.5);
            float sgn = (vCur >= 0.0) ? 1.0 : -1.0;
            float p = fract(vS * vBeads * sgn - vPhi * sgn);
            float bead = exp(-pow((p - 0.80) * 5.0, 2.0));
            float tail = exp(-max(0.0, 0.80 - p) * 2.6) * step(p, 0.80) * 0.45;
            float curBoost = min(1.0, abs(vCur) * 1.15);
            float lum = core * (0.20 + (bead + tail) * (0.50 + 0.50 * curBoost));
            float alpha = min(0.96, lum * (0.32 + 0.68 * vAmp));
            vec3 col = mix(phaseRGB(vAngU), phaseRGB(vAngV), vS);
            outColor = vec4(col * alpha + vec3(bead * core * alpha * 0.30), alpha);
          }`
        );

        // 4. Analytical Barycentric Complex Wave-Field shader (1 instanced tri per face!)
        const feldProg = makeProg(
          gl,
          `#version 300 es
          precision highp float;
          in uint aFace;
          uniform highp sampler2D uVertTex;
          out vec3 vBary;
          out vec2 vPsiA, vPsiB, vPsiC;
          void main() {
            vec4 va = texelFetch(uVertTex, ivec2(int(aFace & 1023u), 0), 0);
            vec4 vb = texelFetch(uVertTex, ivec2(int((aFace >> 10u) & 1023u), 0), 0);
            vec4 vc = texelFetch(uVertTex, ivec2(int((aFace >> 20u) & 1023u), 0), 0);
            vPsiA = vec2(cos(va.z), sin(va.z)) * va.w;
            vPsiB = vec2(cos(vb.z), sin(vb.z)) * vb.w;
            vPsiC = vec2(cos(vc.z), sin(vc.z)) * vc.w;
            vec2 pos = (gl_VertexID == 0) ? va.xy : ((gl_VertexID == 1) ? vb.xy : vc.xy);
            vBary = (gl_VertexID == 0) ? vec3(1,0,0) : ((gl_VertexID == 1) ? vec3(0,1,0) : vec3(0,0,1));
            gl_Position = vec4(pos, 0.0, 1.0);
          }`,
          `#version 300 es
          precision mediump float;
          in vec3 vBary;
          in vec2 vPsiA, vPsiB, vPsiC;
          uniform float uTime;
          out vec4 outColor;
          ${GLSL_COMMON}
          void main() {
            vec2 psi = vBary.x * vPsiA + vBary.y * vPsiB + vBary.z * vPsiC;
            float amp = length(psi);
            float theta = atan(psi.y, psi.x);
            // Equiphase swirl contours reveal exact phase-singularity cores at amp = 0!
            float swirl = pow(0.5 + 0.5 * cos(theta * 3.0 - uTime * 2.2), 5.0);
            float edgeFade = smoothstep(0.0, 0.06, min(vBary.x, min(vBary.y, vBary.z)));
            float coreHole = smoothstep(0.02, 0.20, amp);
            float alpha = min(0.55, (0.14 + 0.34 * amp + swirl * 0.22) * edgeFade * coreHole);
            if (alpha < 0.004) discard;
            vec3 col = phaseRGB(theta);
            outColor = vec4(col * alpha + vec3(swirl * alpha * 0.22), alpha);
          }`
        );

        // 5. Shared point pass for Orbit chiral rings + active flow_gates halos
        const ringProg = makeProg(
          gl,
          `#version 300 es
          in vec2 aPos; in vec4 aColor;
          uniform float uDpr; uniform float uSize;
          out vec4 vColor;
          void main() {
            gl_Position = vec4(aPos, 0.0, 1.0);
            gl_PointSize = uSize * uDpr;
            vColor = aColor;
          }`,
          `#version 300 es
          precision mediump float;
          in vec4 vColor; out vec4 outColor;
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float r2 = dot(d, d) * 4.0;
            if (r2 > 1.0) discard;
            float a = exp(-r2 * 3.0) * vColor.a;
            outColor = vec4(vColor.rgb * a, a);
          }`
        );

        layer.gl = gl;
        layer.lnProg = lnProg; layer.ptProg = ptProg;
        layer.bandProg = bandProg; layer.feldProg = feldProg; layer.ringProg = ringProg;

        const mkBuf = (len, hint) => {
          const b = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, len, hint);
          return b;
        };
        layer.packBuf = mkBuf(layer.pState.byteLength, gl.DYNAMIC_DRAW);
        layer.edgePackBuf = mkBuf(layer.edgePack.byteLength, gl.STATIC_DRAW);
        layer.edgePhiBuf = mkBuf(layer.edgePhi.byteLength, gl.DYNAMIC_DRAW);
        layer.edgeMetaBuf = mkBuf(layer.edgeMeta.byteLength, gl.DYNAMIC_DRAW);
        layer.facePackBuf = mkBuf(layer.facePack.byteLength, gl.STATIC_DRAW);
        layer.ringPosBuf = mkBuf(layer.ringPos.byteLength, gl.DYNAMIC_DRAW);
        layer.ringColBuf = mkBuf(layer.ringCol.byteLength, gl.DYNAMIC_DRAW);
        layer.edgeDirty = true; layer.faceDirty = true;

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAX_VERTS, 1, 0, gl.RGBA, gl.FLOAT, layer.vertTexData);
        layer.vertTex = tex;

        layer.lnLoc = {
          pack: gl.getAttribLocation(lnProg, 'aPack'), tex: gl.getUniformLocation(lnProg, 'uVertTex'),
          time: gl.getUniformLocation(lnProg, 'uTime'), ribbon: gl.getUniformLocation(lnProg, 'uRibbon'),
          trail: gl.getUniformLocation(lnProg, 'uTrailBase'), aspect: gl.getUniformLocation(lnProg, 'uAspect'),
        };
        layer.ptLoc = {
          pack: gl.getAttribLocation(ptProg, 'aPack'), tex: gl.getUniformLocation(ptProg, 'uVertTex'),
          time: gl.getUniformLocation(ptProg, 'uTime'), ribbon: gl.getUniformLocation(ptProg, 'uRibbon'),
          dpr: gl.getUniformLocation(ptProg, 'uDpr'), aspect: gl.getUniformLocation(ptProg, 'uAspect'),
        };
        layer.bandLoc = {
          edge: gl.getAttribLocation(bandProg, 'aEdge'), phi: gl.getAttribLocation(bandProg, 'aPhi'),
          meta: gl.getAttribLocation(bandProg, 'aMeta'), tex: gl.getUniformLocation(bandProg, 'uVertTex'),
          halfW: gl.getUniformLocation(bandProg, 'uHalfW'), aspect: gl.getUniformLocation(bandProg, 'uAspect'),
        };
        layer.feldLoc = {
          face: gl.getAttribLocation(feldProg, 'aFace'), tex: gl.getUniformLocation(feldProg, 'uVertTex'),
          time: gl.getUniformLocation(feldProg, 'uTime'),
        };
        layer.ringLoc = {
          pos: gl.getAttribLocation(ringProg, 'aPos'), col: gl.getAttribLocation(ringProg, 'aColor'),
          dpr: gl.getUniformLocation(ringProg, 'uDpr'), size: gl.getUniformLocation(ringProg, 'uSize'),
        };
      } catch (_) {
        layer.failed = true;
        if (layer.canvas) { layer.canvas.remove(); layer.canvas = null; }
        return false;
      }
    }
    return true;
  }

  function hideLayer(layer) {
    if (layer.target) layer.target.style.opacity = '';
    if (layer.canvas) {
      layer.canvas.hidden = true;
      if (layer.gl) { layer.gl.clearColor(0, 0, 0, 0); layer.gl.clear(layer.gl.COLOR_BUFFER_BIT); }
    }
  }

  function syncCanvasBox(layer, target, scene) {
    const cv = layer.canvas;
    const dpr = min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const w = target.clientWidth || (scene && scene.w) || target.width / dpr || 1;
    const h = target.clientHeight || (scene && scene.h) || target.height / dpr || 1;
    cv.hidden = false;
    cv.style.left = target.offsetLeft + 'px';
    cv.style.top = target.offsetTop + 'px';
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    const pw = max(1, round(w * dpr));
    const ph = max(1, round(h * dpr));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    layer.gl.viewport(0, 0, pw, ph);
    return { w, h, dpr };
  }

  function ensureTopology(layer, scene) {
    const m = scene.m;
    const geo = scene.geo;
    if (!m || !geo || !geo.cells || !geo.cells.length) return false;
    const activeLevel = max(0, min(geo.cells.length - 1, scene.shown >= 0 ? scene.shown : scene.level - 1));
    const key = m.sites + ':' + m.arity + ':' + activeLevel + ':' + orbitAxis;
    if (layer.cacheKey === key) return true;
    layer.cacheKey = key;

    const siteToLocal = new Map();
    const localToSite = [];
    const adj = [];
    const edgeSet = new Set();
    const faceSet = new Set();

    function getLocal(site) {
      let id = siteToLocal.get(site);
      if (id === undefined) {
        if (localToSite.length >= MAX_VERTS) return -1;
        id = localToSite.length;
        siteToLocal.set(site, id);
        localToSite.push(site);
        adj.push([]);
      }
      return id;
    }

    const topLv = geo.cells.length - 1;
    const levels = activeLevel === topLv ? [topLv] : [activeLevel, topLv];
    let edgeCount = 0, faceCount = 0;

    for (const lv of levels) {
      const cells = geo.cells[lv] || [];
      for (let ci = 0; ci < cells.length; ci++) {
        const ids = cells[ci].ids;
        if (!ids || ids.length < 2) continue;
        for (let i = 0; i < ids.length; i++) {
          for (let j = i + 1; j < ids.length; j++) {
            if (edgeCount >= MAX_EDGES) break;
            const uS = ids[i], vS = ids[j];
            const ek = uS < vS ? uS + '-' + vS : vS + '-' + uS;
            if (!edgeSet.has(ek)) {
              const u = getLocal(uS), v = getLocal(vS);
              if (u < 0 || v < 0) continue;
              edgeSet.add(ek);
              adj[u].push(v); adj[v].push(u);
              layer.edgePack[edgeCount++] = (u & 1023) | ((v & 1023) << 10);
            }
          }
        }
        if (ids.length >= 3 && faceCount < MAX_FACES) {
          const tris = ids.length === 3 ? [[0,1,2]] : [[0,1,2],[0,1,3],[0,2,3],[1,2,3]];
          for (const tr of tris) {
            if (faceCount >= MAX_FACES) break;
            const aS = ids[tr[0]], bS = ids[tr[1]], cS = ids[tr[2]];
            const fk = [aS, bS, cS].sort((x, y) => x - y).join('-');
            if (!faceSet.has(fk)) {
              const a = getLocal(aS), b = getLocal(bS), c = getLocal(cS);
              if (a < 0 || b < 0 || c < 0) continue;
              faceSet.add(fk);
              layer.facePack[faceCount++] = (a & 1023) | ((b & 1023) << 10) | ((c & 1023) << 20);
            }
          }
        }
      }
      if (edgeCount >= MAX_EDGES && faceCount >= MAX_FACES) break;
    }

    // Discover exact disjoint C3 rotational orbits around selected corner axis (w, x, y, or z)
    const orbits = [];
    if (m.arity === 4 && typeof m.coords === 'function') {
      const n = m.n || 1;
      const rotC3 = (c) => {
        const X = c[0], Y = c[1], Z = c[2];
        if (orbitAxis === 'x') return [n - Z, X, n - Y];
        if (orbitAxis === 'y') return [Z, n - X, n - Y];
        if (orbitAxis === 'z') return [n - Y, Z, n - X];
        return [Y, Z, X];
      };
      const coordMap = new Map();
      for (let li = 0; li < localToSite.length; li++) {
        const c = m.coords(localToSite[li]);
        coordMap.set(c[0] + ',' + c[1] + ',' + c[2], li);
      }
      const used = new Uint8Array(localToSite.length);
      for (let li = 0; li < localToSite.length; li++) {
        if (used[li]) continue;
        const c1 = m.coords(localToSite[li]);
        const c2 = rotC3(c1);
        const c3 = rotC3(c2);
        const l2 = coordMap.get(c2[0] + ',' + c2[1] + ',' + c2[2]);
        const l3 = coordMap.get(c3[0] + ',' + c3[1] + ',' + c3[2]);
        if (l2 !== undefined && l3 !== undefined && l2 !== li && l3 !== li && l2 !== l3) {
          used[li] = used[l2] = used[l3] = 1;
          orbits.push([li, l2, l3]);
        }
      }
    }

    const nv = localToSite.length;
    layer.localToSite = localToSite;
    layer.adj = adj;
    layer.edgeCount = edgeCount; layer.edgePhi.fill(0, 0, edgeCount); layer.edgeDirty = true;
    layer.faceCount = faceCount; layer.faceDirty = true;
    layer.orbits = orbits; layer.orbitPhase = new Float32Array(orbits.length);
    layer.smoothRe = new Float32Array(nv); layer.smoothIm = new Float32Array(nv);
    layer.sMag = new Float32Array(nv); layer.sAng = new Float32Array(nv);
    layer.deficit = new Float32Array(nv);
    layer.aliveCount = 0; layer.autoDone = false;
    return edgeCount > 0 && nv > 1;
  }

  function pickOutgoing(layer, u, avoidPrev) {
    const nbs = layer.adj[u];
    const len = nbs.length;
    if (len === 0) return -1;
    if (len === 1) return nbs[0];
    const ur = layer.smoothRe[u], ui = layer.smoothIm[u];
    let totalW = 0, bestNb = nbs[0];
    for (let i = 0; i < len; i++) {
      const v = nbs[i];
      if (v === avoidPrev) continue;
      const j = ur * layer.smoothIm[v] - ui * layer.smoothRe[v];
      totalW += j > 0 ? (j + layer.sMag[v] * 0.015) : (layer.sMag[v] * 0.012);
      bestNb = v;
    }
    if (totalW <= 1e-12) {
      let pick = nbs[Math.floor(nextRand(layer) * len)];
      if (pick === avoidPrev) pick = nbs[(Math.floor(nextRand(layer) * (len - 1)) + 1) % len];
      return pick;
    }
    let r = nextRand(layer) * totalW;
    for (let i = 0; i < len; i++) {
      const v = nbs[i];
      if (v === avoidPrev) continue;
      const j = ur * layer.smoothIm[v] - ui * layer.smoothRe[v];
      r -= j > 0 ? (j + layer.sMag[v] * 0.015) : (layer.sMag[v] * 0.012);
      if (r <= 0) return v;
    }
    return bestNb;
  }

  function renderLayer(layer, scene, frameData, dt, isPrimary, clock) {
    if (!active || !scene || !scene.m || !scene.field || !scene.geo || !scene.matrix) {
      hideLayer(layer);
      return;
    }
    const target = scene.el || scene.canvas || scene.cv;
    if (!target || target.hidden || !ensureGL(layer, target)) {
      hideLayer(layer);
      return;
    }
    layer.target = target;
    target.style.opacity = String(gridOpacity);
    if (isPrimary) ensureHUD(target);
    if (!ensureTopology(layer, scene)) {
      hideLayer(layer);
      return;
    }

    const { w, h, dpr } = syncCanvasBox(layer, target, scene);
    const gl = layer.gl;
    const { points } = scene.geo;
    const { mag, ang } = scene.field;
    const localToSite = layer.localToSite;
    const nv = localToSite.length;
    const tickRate = (clock && clock.playing && clock.speed > 0) ? clock.speed : 1.0;

    // 1. Update ONLY nv active vertices & upload compact nv×1 RGBA32F table
    const blend = layer.aliveCount === 0 ? 1.0 : (1 - exp(-dt * max(4, tickRate * 2.2)));
    let sumMag = 0, maxMag = 0;
    for (let i = 0; i < nv; i++) {
      const site = localToSite[i];
      const m = Number.isFinite(mag[site]) ? mag[site] : 0;
      const a = Number.isFinite(ang[site]) ? ang[site] : 0;
      const sr = layer.smoothRe[i] + (m * cos(a) - layer.smoothRe[i]) * blend;
      const si = layer.smoothIm[i] + (m * sin(a) - layer.smoothIm[i]) * blend;
      layer.smoothRe[i] = sr; layer.smoothIm[i] = si;
      const sm = hypot(sr, si);
      layer.sMag[i] = sm;
      layer.sAng[i] = sm > 1e-10 ? Math.atan2(si, sr) : a;
      sumMag += sm;
      if (sm > maxMag) maxMag = sm;
    }

    const invMax = maxMag > 1e-10 ? 1 / maxMag : 0;
    const vtx = layer.vertTexData;
    for (let i = 0; i < nv; i++) {
      scene.camera(points[localToSite[i]], tmpCam);
      const o4 = i * 4;
      vtx[o4] = (tmpCam[0] / w) * 2 - 1;
      vtx[o4 + 1] = 1 - (tmpCam[1] / h) * 2;
      vtx[o4 + 2] = layer.sAng[i];
      vtx[o4 + 3] = layer.sMag[i] * invMax;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.vertTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nv, 1, gl.RGBA, gl.FLOAT, vtx.subarray(0, nv * 4));

    if (isPrimary && autoQuantum && !layer.autoDone && sumMag > 1e-8) {
      quantum = max(1e-4, min(10, sumMag / 1100));
      layer.autoDone = true;
      if (hudQSlider) hudQSlider.value = String(max(-4, min(1, log10(quantum))));
      if (hudQVal) hudQVal.textContent = fmtNum(quantum);
    }

    const aspectX = w / max(1, h);
    const invM2 = maxMag > 1e-10 ? 1 / (maxMag * maxMag) : 0;
    const sRe = layer.smoothRe, sIm = layer.smoothIm;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    let ringDots = 0;
    const rPos = layer.ringPos, rCol = layer.ringCol;

    if (mode === 'band') {
      const ec = layer.edgeCount;
      if (ec > 0) {
        if (layer.edgeDirty) {
          gl.bindBuffer(gl.ARRAY_BUFFER, layer.edgePackBuf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, layer.edgePack.subarray(0, ec));
          layer.edgeDirty = false;
        }
        const invQ = 1 / max(1e-6, quantum);
        const ePhi = layer.edgePhi, eMeta = layer.edgeMeta, ePack = layer.edgePack;
        for (let e = 0; e < ec; e++) {
          const ep = ePack[e];
          const u = ep & 1023, v = (ep >>> 10) & 1023;
          const jNorm = max(-2.0, min(2.0, (sRe[u] * sIm[v] - sIm[u] * sRe[v]) * invM2));
          const magEdge = (layer.sMag[u] + layer.sMag[v]) * 0.5;
          const beads = max(1.0, min(14.0, (magEdge * invQ) / max(1, ec < 20 ? 8 : 2)));
          const sgn = jNorm >= 0 ? 1 : -1;
          const vFrac = min(1.35, abs(jNorm) * INV_SIN120);
          ePhi[e] = (ePhi[e] + sgn * tickRate * (0.22 + vFrac * 0.78) * flowSpeed * dt) % 1000;
          eMeta[e * 2] = beads; eMeta[e * 2 + 1] = jNorm;
        }
        if (isPrimary && hudCount) hudCount.textContent = ec + ' Kanten · ' + fmtBytes(ec * 4);
        gl.useProgram(layer.bandProg);
        gl.uniform1i(layer.bandLoc.tex, 0);
        gl.uniform1f(layer.bandLoc.halfW, nv <= 4 ? 0.028 : (nv <= 10 ? 0.017 : 0.010));
        gl.uniform2f(layer.bandLoc.aspect, aspectX, 1.0);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.edgePackBuf);
        gl.enableVertexAttribArray(layer.bandLoc.edge);
        gl.vertexAttribIPointer(layer.bandLoc.edge, 1, gl.UNSIGNED_INT, 0, 0);
        gl.vertexAttribDivisor(layer.bandLoc.edge, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.edgePhiBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ePhi.subarray(0, ec));
        gl.enableVertexAttribArray(layer.bandLoc.phi);
        gl.vertexAttribPointer(layer.bandLoc.phi, 1, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(layer.bandLoc.phi, 1);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.edgeMetaBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, eMeta.subarray(0, ec * 2));
        gl.enableVertexAttribArray(layer.bandLoc.meta);
        gl.vertexAttribPointer(layer.bandLoc.meta, 2, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(layer.bandLoc.meta, 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ec);
        gl.vertexAttribDivisor(layer.bandLoc.edge, 0);
        gl.vertexAttribDivisor(layer.bandLoc.phi, 0);
        gl.vertexAttribDivisor(layer.bandLoc.meta, 0);
      }
    } else if (mode === 'feld') {
      const fc = layer.faceCount;
      if (fc > 0) {
        if (layer.faceDirty) {
          gl.bindBuffer(gl.ARRAY_BUFFER, layer.facePackBuf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, layer.facePack.subarray(0, fc));
          layer.faceDirty = false;
        }
        if (isPrimary && hudCount) hudCount.textContent = fc + ' Flächen · ' + fmtBytes(fc * 4);
        gl.useProgram(layer.feldProg);
        gl.uniform1i(layer.feldLoc.tex, 0);
        gl.uniform1f(layer.feldLoc.time, simTime * tickRate * flowSpeed * 0.5);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.facePackBuf);
        gl.enableVertexAttribArray(layer.feldLoc.face);
        gl.vertexAttribIPointer(layer.feldLoc.face, 1, gl.UNSIGNED_INT, 0, 0);
        gl.vertexAttribDivisor(layer.feldLoc.face, 1);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, fc);
        gl.vertexAttribDivisor(layer.feldLoc.face, 0);
      }
    } else if (mode === 'orbits') {
      // Exact C3-orbit chiral DFT glyphs with honest net chirality (|u+| - |u-|)!
      // Pure standing waves (|u+| == |u-|) sit still in neutral silver-white '='.
      const orbits = layer.orbits;
      let bits = '';
      for (let oi = 0; oi < orbits.length && ringDots < MAX_RING_DOTS - 28; oi++) {
        const [a, b, c] = orbits[oi];
        const pr = (sRe[a] + sRe[b]*C3_R + sIm[b]*C3_I + sRe[c]*C3_R - sIm[c]*C3_I) / 3;
        const pi_ = (sIm[a] - sRe[b]*C3_I + sIm[b]*C3_R + sRe[c]*C3_I + sIm[c]*C3_R) / 3;
        const mr = (sRe[a] + sRe[b]*C3_R - sIm[b]*C3_I + sRe[c]*C3_R + sIm[c]*C3_I) / 3;
        const mi = (sIm[a] + sRe[b]*C3_I + sIm[b]*C3_R - sRe[c]*C3_I + sIm[c]*C3_R) / 3;
        const ap = hypot(pr, pi_), am = hypot(mr, mi);
        const totalChiral = max(ap, am) / (maxMag + 1e-12);
        const netNorm = (ap - am) / (maxMag + 1e-12);
        const isStanding = abs(netNorm) < 0.025;
        const isOne = netNorm > 0;
        bits += totalChiral <= 0.04 ? '·' : (isStanding ? '=' : (isOne ? '1' : '0'));
        layer.orbitPhase[oi] = (layer.orbitPhase[oi] + netNorm * tickRate * flowSpeed * 2.4 * dt) % TAU;

        const oa = a * 4, ob = b * 4, oc = c * 4;
        const mx = (vtx[oa] + vtx[ob] + vtx[oc]) / 3;
        const my = (vtx[oa + 1] + vtx[ob + 1] + vtx[oc + 1]) / 3;
        const e1x = vtx[oa] - mx, e1y = vtx[oa + 1] - my;
        const e2x = (vtx[ob] - vtx[oc]) * 0.57735, e2y = (vtx[ob + 1] - vtx[oc + 1]) * 0.57735;
        const rScale = 0.72;
        const dir = isStanding ? 1 : (isOne ? 1 : -1);
        const cr = isStanding ? 0.78 : (isOne ? 0.24 : 0.65);
        const cg = isStanding ? 0.84 : (isOne ? 0.90 : 0.54);
        const cb = isStanding ? 0.82 : (isOne ? 0.72 : 0.98);
        const cr2 = isStanding ? 0.90 : (isOne ? 0.99 : 0.94);
        const cg2 = isStanding ? 0.94 : (isOne ? 0.87 : 0.42);
        const cb2 = isStanding ? 0.92 : (isOne ? 0.48 : 0.38);
        const dots = 24;
        for (let d = 0; d < dots; d++) {
          const u = d / dots;
          const th = layer.orbitPhase[oi] + dir * u * TAU * (isStanding ? 1.0 : 0.88);
          const ct = cos(th) * rScale, st = sin(th) * rScale;
          rPos[ringDots * 2] = mx + e1x * ct + e2x * st;
          rPos[ringDots * 2 + 1] = my + e1y * ct + e2y * st;
          const al = isStanding
            ? max(0.04, totalChiral * 0.46)
            : max(0.05, totalChiral * (0.15 + 0.85 * u * u));
          rCol[ringDots * 4] = cr + (cr2 - cr) * u;
          rCol[ringDots * 4 + 1] = cg + (cg2 - cg) * u;
          rCol[ringDots * 4 + 2] = cb + (cb2 - cb) * u;
          rCol[ringDots * 4 + 3] = al;
          ringDots++;
        }
      }
      if (isPrimary && hudCount) {
        hudCount.textContent = orbits.length ? ('⊥' + orbitAxis + ' · ' + orbits.length + ' · ' + bits.slice(0, 11)) : 'Nur T₁+ (3D)';
      }
    } else {
      // Mode 1: 4-Byte Uint32 L1-cache particle swarm
      const targetCount = sumMag > 1e-9 ? min(MAX_PARTICLES, max(0, round(sumMag / max(1e-6, quantum)))) : 0;
      const pState = layer.pState;
      if (layer.aliveCount < targetCount) {
        const def = layer.deficit;
        const invQ = 1 / max(1e-6, quantum);
        for (let i = 0; i < nv; i++) def[i] = layer.sMag[i] * invQ;
        for (let k = 0; k < layer.aliveCount; k++) { const u = pState[k] & 1023; if (u < nv) def[u] -= 1; }
        let totalDef = 0;
        for (let i = 0; i < nv; i++) if (def[i] > 0) totalDef += def[i];
        const need = targetCount - layer.aliveCount;
        const maxSpawn = layer.aliveCount === 0 ? need : min(need, max(12, round(need * 0.25 + 6)));
        for (let s = 0; s < maxSpawn && layer.aliveCount < MAX_PARTICLES; s++) {
          let src = -1;
          if (totalDef > 1e-9) {
            let r = nextRand(layer) * totalDef;
            for (let i = 0; i < nv; i++) {
              if (def[i] > 0) { r -= def[i]; if (r <= 0) { src = i; break; } }
            }
          }
          if (src < 0) src = Math.floor(nextRand(layer) * nv);
          const dst = pickOutgoing(layer, src, -1);
          if (dst < 0) continue;
          const initS = layer.aliveCount < targetCount * 0.85 ? Math.floor(nextRand(layer) * 4096) : 0;
          pState[layer.aliveCount++] = (src & 1023) | ((dst & 1023) << 10) | ((initS & 4095) << 20);
          def[src] -= 1; totalDef = max(0, totalDef - 1);
        }
      }
      const baseTickStep = tickRate * flowSpeed * dt * 4096;
      let excess = max(0, layer.aliveCount - targetCount);
      let k = 0;
      while (k < layer.aliveCount) {
        const pack = pState[k];
        let u = pack & 1023, v = (pack >>> 10) & 1023, s = pack >>> 20;
        if (u >= nv || v >= nv) { pState[k] = pState[--layer.aliveCount]; continue; }
        const jNorm = (sRe[u] * sIm[v] - sIm[u] * sRe[v]) * invM2;
        const vFrac = jNorm > 0 ? min(1.35, jNorm * INV_SIN120) : 0;
        const jitter = 0.91 + (((k * 2654435761) >>> 24) / 256) * 0.18;
        s += round(baseTickStep * (0.22 + vFrac * 0.78) * jitter);
        if (s >= 4096) {
          if (excess > 0) { pState[k] = pState[--layer.aliveCount]; excess--; continue; }
          let guard = 0;
          while (s >= 4096 && guard < 3) {
            const nextV = pickOutgoing(layer, v, u);
            if (nextV < 0) { s = 0; break; }
            s -= 4096; u = v; v = nextV; guard++;
          }
          if (s >= 4096) s = 4095;
        }
        pState[k] = (u & 1023) | ((v & 1023) << 10) | ((s & 4095) << 20);
        k++;
      }
      if (targetCount === 0 && sumMag < 1e-6) layer.aliveCount = 0;
      const alive = layer.aliveCount;
      if (isPrimary && hudCount) hudCount.textContent = alive.toLocaleString('de-DE') + ' ● · ' + fmtBytes(alive * 4);
      if (alive > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.packBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pState.subarray(0, alive));
        const ribbon = (nv <= 4 ? 0.08 : (nv <= 10 ? 0.045 : 0.025)) * ((scene.scalePx || min(w, h) * 0.42) / max(1, min(w, h)) * 1.8);
        const trailBase = min(0.24, 0.065 + tickRate * flowSpeed * 0.012);
        gl.useProgram(layer.lnProg);
        gl.uniform1i(layer.lnLoc.tex, 0);
        gl.uniform1f(layer.lnLoc.time, simTime);
        gl.uniform1f(layer.lnLoc.ribbon, ribbon);
        gl.uniform1f(layer.lnLoc.trail, trailBase);
        gl.uniform2f(layer.lnLoc.aspect, aspectX, 1.0);
        gl.enableVertexAttribArray(layer.lnLoc.pack);
        gl.vertexAttribIPointer(layer.lnLoc.pack, 1, gl.UNSIGNED_INT, 0, 0);
        gl.vertexAttribDivisor(layer.lnLoc.pack, 1);
        gl.drawArraysInstanced(gl.LINES, 0, 2, alive);
        gl.vertexAttribDivisor(layer.lnLoc.pack, 0);
        gl.useProgram(layer.ptProg);
        gl.uniform1i(layer.ptLoc.tex, 0);
        gl.uniform1f(layer.ptLoc.time, simTime);
        gl.uniform1f(layer.ptLoc.ribbon, ribbon);
        gl.uniform1f(layer.ptLoc.dpr, dpr);
        gl.uniform2f(layer.ptLoc.aspect, aspectX, 1.0);
        gl.enableVertexAttribArray(layer.ptLoc.pack);
        gl.vertexAttribIPointer(layer.ptLoc.pack, 1, gl.UNSIGNED_INT, 0, 0);
        gl.vertexAttribDivisor(layer.ptLoc.pack, 1);
        gl.drawArraysInstanced(gl.POINTS, 0, 1, alive);
        gl.vertexAttribDivisor(layer.ptLoc.pack, 0);
      }
    }

    if (isPrimary && hudQVal && autoQuantum) hudQVal.textContent = fmtNum(quantum);

    // Append active flow_gates golden rings onto shared ring pass
    if (frameData && typeof TET !== 'undefined' && TET.pair && nv <= 320) {
      for (let i = 0; i < nv && ringDots < MAX_RING_DOTS; i++) {
        const pair = TET.pair(frameData, 5, localToSite[i]);
        const fg = hypot(pair[0], pair[1]);
        if (!Number.isFinite(fg) || fg <= 1e-4) continue;
        const o4 = i * 4;
        const cx = (vtx[o4] * 0.5 + 0.5) * w;
        const cy = (1 - (vtx[o4 + 1] * 0.5 + 0.5)) * h;
        const ringR = min(46, (nv <= 4 ? 22 : (nv <= 10 ? 16 : 10)) + log1p(fg) * 6.5);
        const al = min(0.95, 0.36 + log1p(fg) * 0.2);
        const spin = simTime * 2.1 + i * 0.7;
        for (let d = 0; d < 12 && ringDots < MAX_RING_DOTS; d++) {
          const th = (d / 12) * TAU + spin;
          rPos[ringDots * 2] = ((cx + cos(th) * ringR) / w) * 2 - 1;
          rPos[ringDots * 2 + 1] = 1 - ((cy + sin(th) * ringR) / h) * 2;
          rCol[ringDots * 4] = 0.99; rCol[ringDots * 4 + 1] = 0.87; rCol[ringDots * 4 + 2] = 0.48; rCol[ringDots * 4 + 3] = al;
          ringDots++;
        }
      }
    }

    if (ringDots > 0) {
      gl.useProgram(layer.ringProg);
      gl.uniform1f(layer.ringLoc.dpr, dpr);
      gl.uniform1f(layer.ringLoc.size, mode === 'orbits' ? (nv <= 10 ? 9.5 : 6.8) : 5.2);
      gl.bindBuffer(gl.ARRAY_BUFFER, layer.ringPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rPos.subarray(0, ringDots * 2));
      gl.enableVertexAttribArray(layer.ringLoc.pos);
      gl.vertexAttribPointer(layer.ringLoc.pos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, layer.ringColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, rCol.subarray(0, ringDots * 4));
      gl.enableVertexAttribArray(layer.ringLoc.col);
      gl.vertexAttribPointer(layer.ringLoc.col, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, ringDots);
    }
  }

  function frame(now, sceneA, sceneB, frameA, frameB, clock) {
    const dt = lastNow ? min(0.05, max(0.001, (now - lastNow) / 1000)) : 0.016;
    lastNow = now;
    if (!active) {
      hideLayer(layers.A);
      hideLayer(layers.B);
      if (hud) hud.hidden = true;
      return;
    }
    simTime += dt;
    renderLayer(layers.A, sceneA, frameA, dt, true, clock);
    renderLayer(layers.B, sceneB, frameB, dt, false, clock);
  }

  function toggle(force) {
    active = typeof force === 'boolean' ? force : !active;
    if (!active) { hideLayer(layers.A); hideLayer(layers.B); }
    else applyGridOpacity();
    if (hud) hud.hidden = !active;
    return active;
  }

  function dispose() {
    toggle(false);
    for (const layer of Object.values(layers)) {
      layer.gl?.getExtension('WEBGL_lose_context')?.loseContext();
      layer.canvas?.remove();
    }
    hud?.remove();
  }
  return { toggle, frame, dispose, supported: () => !layers.A.failed };
}
