/* Rimjhim. Live radar, HRRR radar forecast and GOES satellite with motion-tracked playback. */
const $ = id => document.getElementById(id), MIN = 6e4, HR = 36e5;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const fmt = o => { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', ...o }); return t => f.format(t); };
const fClock = fmt({ weekday: 'short', hour: 'numeric', minute: '2-digit' }), fHr = fmt({ hour: 'numeric' }), fDay = fmt({ weekday: 'short', hour: 'numeric' }), fAlert = t => (new Date(t).getMinutes() ? fClock : fDay)(t), fH24 = fmt({ hour: 'numeric', hourCycle: 'h23' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
async function getJSON(u, tries = 3) {
  for (let k = 1; ; k++) try { const r = await fetch(u); if (!r.ok) throw Error(r.status); return await r.json(); }
  catch (e) { if (k >= tries) throw e; await new Promise(r => setTimeout(r, 800 * k)); }
}

/* ---------- Base map ---------- */
const map = L.map('map', { zoomControl: false, minZoom: 5, maxZoom: 11, zoomSnap: .5 }).setView([34.0, -118.5], 8);
map.attributionControl.setPrefix('Leaflet');
L.control.zoom({ position: 'topright' }).addTo(map);
[['weather', 350], ['roads', 370], ['labels', 440]].forEach(([n, z]) => { const p = map.createPane(n); p.style.zIndex = z; p.style.pointerEvents = 'none'; });
const esri = p => `https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/{z}/{y}/{x}`;
let bases = [], baseOK = false;
function setTheme(t) {
  bases.forEach(b => b.remove());
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
  const [base, ref] = { dark: ['Canvas/World_Dark_Gray_Base', 'Canvas/World_Dark_Gray_Reference'], light: ['Canvas/World_Light_Gray_Base', 'Canvas/World_Light_Gray_Reference'], sat: ['World_Imagery', 'Reference/World_Boundaries_and_Places'] }[t];
  bases = [L.tileLayer(esri(base), { attribution: 'Map: Esri. Radar: NOAA via Iowa Environmental Mesonet. Satellite: NASA GIBS. Forecasts: NWS, Open-Meteo' }), L.tileLayer(esri('Reference/World_Transportation'), { pane: 'roads', opacity: t === 'light' ? .45 : .3 }), L.tileLayer(esri(ref), { pane: 'labels' })];
  bases[0].on('tileload', () => { baseOK = true; $('offline').hidden = true; });
  bases.forEach(b => b.addTo(map)); drawChart(); dirty = true;
}

/* ---------- Worker: download, decode and motion tracking, off the main thread ---------- */
const workerSource = () => {
  // Radar reflectivity (dBZ) for each color in the IEM palette, from their published lookup table.
  const PAL = [[0, 198, 201, 180], [5, 124, 137, 175], [10, 65, 91, 158], [11.5, 77, 125, 178], [15, 96, 180, 212], [17.5, 111, 214, 232], [18.5, 89, 214, 179], [21, 53, 214, 91], [21.5, 17, 213, 24], [24, 15, 188, 21], [29, 12, 145, 16], [34.5, 9, 94, 9], [35, 50, 115, 8], [37, 132, 157, 6], [39.5, 234, 210, 4], [40, 255, 226, 0], [49, 255, 128, 0], [49.5, 255, 0, 0], [52, 213, 0, 0], [58.5, 113, 0, 0], [59, 255, 255, 255], [63.5, 255, 146, 255], [68.5, 225, 11, 227]];
  const seen = new Map(), low = new Map(), cache = new Map();
  function dbz(k) {
    let v = seen.get(k); if (v !== undefined) return v;
    const r = k >> 16, g = k >> 8 & 255, b = k & 255; let best = 1e9; v = 0;
    for (let i = 0; i < PAL.length - 1; i++) for (let s = 0; s < 1; s += .125) { const p = PAL[i], q = PAL[i + 1], d = (r - p[1] - (q[1] - p[1]) * s) ** 2 + (g - p[2] - (q[2] - p[2]) * s) ** 2 + (b - p[3] - (q[3] - p[3]) * s) ** 2; if (d < best) { best = d; v = p[0] + (q[0] - p[0]) * s; } }
    v = Math.round(v * 3.6); seen.set(k, v); return v;
  }
  async function tile(u) {
    if (cache.has(u)) return cache.get(u);
    const alt = u.replace('mesonet.agron.iastate.edu', 'iem.weather.im');
    for (const x of [u, alt, u, alt]) try {
      const r = await fetch(x, { signal: AbortSignal.timeout(7000) }); if (r.status === 404) return null; if (!r.ok) throw 0;
      const b = await createImageBitmap(await r.blob());
      if (cache.size > 900) { const [k, o] = cache.entries().next().value; cache.delete(k); o.close(); }
      cache.set(u, b); return b;
    } catch (e) { await new Promise(r => setTimeout(r, 300)); }
    return null;
  }
  async function frame(m) {
    const W = m.cols * 256, H = m.rows * 256, c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    const im = await Promise.all(m.urls.map(tile)); let ok = 0;
    im.forEach((b, i) => { if (b) { ok++; c.drawImage(b, i % m.cols * 256, (i / m.cols | 0) * 256); } });
    if (ok < im.length / 2) return postMessage({ id: m.id, dead: true });
    const d = c.getImageData(0, 0, W, H).data, n = W * H, w = W / 2, h = H / 2, lo = new Uint8Array(w * h); let out;
    if (m.sat) {
      out = new Uint8Array(d.buffer);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * 2 * W + x * 2) * 4, r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); lo[y * w + x] = mx - mn < 40 ? mx * .5 : b === mx ? 135 : 165 + r * .35; }
    } else {
      out = new Uint8Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) if (d[j + 3]) out[i] = dbz(d[j] << 16 | d[j + 1] << 8 | d[j + 2]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * W + x * 2; lo[y * w + x] = (out[i] + out[i + 1] + out[i + W] + out[i + W + 1]) >> 2; }
    }
    low.set(m.id, { a: lo, w, h });
    postMessage({ id: m.id, W, H, sat: m.sat, buf: out.buffer }, [out.buffer]);
  }
  // Block matching: first one shift for the whole view, then a local refinement per 16 px block, then smoothing.
  function flow(m) {
    const A = low.get(m.a), B = low.get(m.b); if (!A || !B || A.w !== B.w || A.h !== B.h) return;
    const { w, h } = A, a = A.a, b = B.a, R = Math.min(18, Math.ceil(m.reach)), bw = w / 16, bh = h / 16;
    let gx = 0, gy = 0, gb = 1e9;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let s = 0, n = 0; for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y += 3) for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x += 3) { s += Math.abs(a[y * w + x] - b[(y + dy) * w + x + dx]); n++; }
      s = s / n * (1 + .004 * Math.hypot(dx, dy)); if (s < gb) { gb = s; gx = dx; gy = dy; }
    }
    const raw = new Float32Array(bw * bh * 3), S = 5, side = 2 * S + 1, cost = new Float32Array(side * side);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const cx = i * 16 + 8, cy = j * 16 + 8; let best = 1e9, bi = 0, sum = 0, mass = 0;
      for (let y = cy - 16; y < cy + 16; y += 2) for (let x = cx - 16; x < cx + 16; x += 2) if (x >= 0 && y >= 0 && x < w && y < h) mass += a[y * w + x];
      for (let q = 0; q < side * side; q++) {
        const dx = gx + q % side - S, dy = gy + (q / side | 0) - S; let s = 0, n = 1;
        for (let y = cy - 16; y < cy + 16; y += 2) for (let x = cx - 16; x < cx + 16; x += 2) { const X = x + dx, Y = y + dy; if (x < 0 || y < 0 || x >= w || y >= h || X < 0 || Y < 0 || X >= w || Y >= h) continue; s += Math.abs(a[y * w + x] - b[Y * w + X]); n++; }
        s = s / n + .12 * Math.hypot(dx - gx, dy - gy); cost[q] = s; sum += s; if (s < best) { best = s; bi = q; }
      }
      const qx = bi % side, qy = bi / side | 0, sub = (l, c, r) => { const d = l - 2 * c + r; return d > 1e-3 ? Math.max(-.5, Math.min(.5, .5 * (l - r) / d)) : 0; };
      const o = (j * bw + i) * 3;
      raw[o] = gx + qx - S + (qx && qx < side - 1 ? sub(cost[bi - 1], cost[bi], cost[bi + 1]) : 0);
      raw[o + 1] = gy + qy - S + (qy && qy < side - 1 ? sub(cost[bi - side], cost[bi], cost[bi + side]) : 0);
      raw[o + 2] = mass < 400 ? 0 : Math.max(0, sum / (side * side) - best) / (best + 2);
    }
    const out = new Float32Array(bw * bh * 2);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      let u = gx * .03, v = gy * .03, t = .03;
      for (let y = Math.max(0, j - 4); y <= Math.min(bh - 1, j + 4); y++) for (let x = Math.max(0, i - 4); x <= Math.min(bw - 1, i + 4); x++) { const o = (y * bw + x) * 3, k = raw[o + 2] * Math.exp(-((x - i) ** 2 + (y - j) ** 2) / 5); u += raw[o] * k; v += raw[o + 1] * k; t += k; }
      out[(j * bw + i) * 2] = u / t / w; out[(j * bw + i) * 2 + 1] = v / t / h;
    }
    postMessage({ flow: m.key, bw, bh, buf: out.buffer }, [out.buffer]);
  }
  onmessage = async e => {
    const m = e.data;
    if (m.drop) m.drop.forEach(i => low.delete(i));
    else if (m.warm) { for (const u of m.warm) await tile(u); }
    else if (m.a) flow(m); else frame(m);
  };
};
const worker = new Worker(URL.createObjectURL(new Blob([`(${workerSource})()`], { type: 'text/javascript' })));

/* ---------- WebGL: slide rain along its measured path between two frames ---------- */
const glc = el('canvas'); glc.id = 'gl'; map.getPane('weather').append(glc);
const gl = glc.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
let prog, U = {}, lut;
if (gl) {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
  uniform vec4 box; out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); uv=mix(box.xy,box.zw,p); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1); }`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es
  precision highp float; precision highp sampler2D;
  in vec2 uv; out vec4 o; uniform sampler2D A,B,F,P; uniform float k,op; uniform vec2 size; uniform bool sat;
  vec4 smoothTex(sampler2D t, vec2 c){ vec2 p=c*size-.5, f=fract(p); p-=f; vec2 q=1.-f, w0=q*q*q/6., w3=f*f*f/6., w1=2./3.-.5*f*f*(2.-f), w2=2./3.-.5*q*q*(2.-q);
    vec2 g0=w0+w1, g1=w2+w3, a=(p-.5+w1/g0)/size, b=(p+1.5+w3/g1)/size;
    return g0.y*(g0.x*texture(t,a)+g1.x*texture(t,vec2(b.x,a.y)))+g1.y*(g0.x*texture(t,vec2(a.x,b.y))+g1.x*texture(t,b)); }
  void main(){ if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) discard;
    vec2 f=texture(F,uv).rg; vec4 v=mix(smoothTex(A,uv-f*k),smoothTex(B,uv+f*(1.-k)),k);
    if(sat){ o=vec4(v.rgb*v.a,v.a)*op; } else { vec4 c=texture(P,vec2(v.r,.5)); o=vec4(c.rgb*c.a,c.a)*op; } }`));
  gl.linkProgram(prog); gl.useProgram(prog);
  ['box', 'A', 'B', 'F', 'P', 'k', 'op', 'size', 'sat'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  ['A', 'B', 'F', 'P'].forEach((n, i) => gl.uniform1i(U[n], i));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
}
const RAIN = [[6, 90, 150, 190, 0], [12, 92, 168, 205, .35], [18, 70, 196, 190, .72], [23, 52, 190, 110, .85], [30, 24, 150, 62, .9], [36, 96, 176, 40, .92], [40, 250, 220, 50, .94], [46, 255, 156, 32, .95], [51, 240, 62, 40, .96], [58, 190, 20, 60, .97], [66, 232, 90, 220, .98]];
function texture(w, h, fi, f, t, data) {
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, f, t, data);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, ...p)); return x;
}
let zero;
if (gl) {
  const d = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) { const z = i / 3.6; let j = 0; while (j < RAIN.length - 2 && z > RAIN[j + 1][0]) j++; const p = RAIN[j], q = RAIN[j + 1], s = cl((z - p[0]) / (q[0] - p[0]), 0, 1); for (let c = 0; c < 4; c++) d[i * 4 + c] = (p[c + 1] + (q[c + 1] - p[c + 1]) * s) * (c === 3 ? 255 : 1); }
  lut = texture(256, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d);
  zero = texture(1, 1, gl.RG16F, gl.RG, gl.FLOAT, new Float32Array(2));
}

/* ---------- Frames ---------- */
const IEM = 'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/', RUN = 'data/gis/images/4326/hrrr/refd_0060.json';
const gibs = (l, z, t) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${l}/default/${new Date(t).toISOString().slice(0, 19)}Z/GoogleMapsCompatible_Level${z}/{z}/{y}/{x}.png`;
const stamp = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 12);
let mode = 'radar', ahead = 6, tracks = [], cur = Date.now(), t0 = cur - 2 * HR, t1 = cur + 6 * HR, playing = !calm, speed = 1, build = 0, uid = 1, dirty = true, fade = 1, hold = 0;
const byId = new Map(), flows = new Map();

function radarTimes(now, init, hours) {
  const a = [], last = Math.floor((now - 6 * MIN) / (5 * MIN)) * 5 * MIN;
  for (let t = last - 110 * MIN; t <= last; t += 10 * MIN) a.push({ t, url: IEM + `ridge::USCOMP-N0Q-${stamp(t)}/{z}/{x}/{y}.png` });
  if (init) for (let m = Math.ceil((now - init) / MIN / 15) * 15; m <= 1080 && init + m * MIN <= now + hours * HR + 1; m += 15) a.push({ t: init + m * MIN, url: IEM + `hrrr::REFD-F${String(m).padStart(4, '0')}-0/{z}/{x}/{y}.png?run=${init / MIN}`, future: true });
  return a;
}
const probe = u => new Promise(r => { const i = new Image; i.onload = () => r(true); i.onerror = () => r(false); i.src = u; });
async function satTimes(now, name, z) {
  let t = Math.floor((now - 20 * MIN) / (10 * MIN)) * 10 * MIN, k = 0;
  for (; k < 14; k++, t -= 10 * MIN) if (await probe(gibs(name, z, t).replace('{z}', 6).replace('{y}', 25).replace('{x}', 10))) break;
  return k === 14 ? [] : Array.from({ length: 24 }, (_, i) => ({ t: t - (23 - i) * 10 * MIN, url: gibs(name, z, t - (23 - i) * 10 * MIN) }));
}
let runAsk = null;
function modelRun() {
  if (!runAsk || Date.now() - runAsk.at > 5 * MIN) runAsk = { at: Date.now(), p: Promise.any(['https://mesonet.agron.iastate.edu/', 'https://iem.weather.im/'].map(h => getJSON(h + RUN, 2))).then(j => Date.parse(j.model_init_utc)).catch(() => { runAsk = null; return null; }) };
  return runAsk.p;
}
async function findSets(m, hours) {
  const now = Date.now();
  if (m === 'radar') { const init = await modelRun(); return { note: init ? '' : 'Forecast radar is not answering. Showing past radar only.', sets: [{ sat: false, op: .9, list: radarTimes(now, init, hours) }] }; }
  if (m === 'geo') return { note: '', sets: [{ sat: true, op: 1, max: 7, list: await satTimes(now, 'GOES-West_ABI_GeoColor', 7) }] };
  const s = [{ sat: true, op: m === 'both' ? .62 : .85, max: 6, list: await satTimes(now, 'GOES-West_ABI_Band13_Clean_Infrared', 6) }];
  if (m === 'both') s.push({ sat: false, op: .92, list: radarTimes(now, null, 0) });
  return { note: '', sets: s };
}

/* A view is one layer with all its frames. Finished views stay in memory so switching back is instant. */
const views = new Map(), NAMES = { radar: 'rain radar', ir: 'clouds', both: 'clouds and rain', geo: 'satellite photos' };
let V = null, staged = null, warmed = false;
const viewKey = () => mode === 'radar' ? 'radar' + ahead : mode;
function bounds(s) { const z = cl(Math.ceil(map.getZoom()) - 2, 4, Math.min(7, s.max || 7)); return { z, a: map.project(map.containerPointToLatLng([0, 0]), z), b: map.project(map.containerPointToLatLng(map.getSize()), z) }; }
const covers = v => v.tracks.every(t => { const n = bounds(t.set); return t.z === n.z && n.a.x >= t.x * 256 && n.a.y >= t.y * 256 && n.b.x <= (t.x + t.cols) * 256 && n.b.y <= (t.y + t.rows) * 256; });
function makeView(key, found, made) {
  const sets = found.sets.filter(x => x.list.length); if (!sets.length) return null;
  const v = { key, found, made, note: found.note, t0: Math.max(...sets.map(x => x.list[0].t)), t1: Math.min(...sets.map(x => x.list[x.list.length - 1].t)) };
  v.tracks = sets.map(set => {
    const { z, a, b } = bounds(set), px = (b.x - a.x) * .12, py = (b.y - a.y) * .12, x = Math.floor((a.x - px) / 256), y = Math.floor((a.y - py) / 256), cols = Math.floor((b.x + px) / 256) - x + 1, rows = Math.floor((b.y + py) / 256) - y + 1;
    const t = { z, x, y, cols, rows, sat: set.sat, op: set.op, set, view: v }; t.frames = set.list.map(f => ({ ...f, id: uid++, track: t })); t.frames.forEach(f => byId.set(f.id, f)); return t;
  });
  return v;
}
function freeView(v) {
  if (!v) return; const ids = [];
  v.tracks.forEach(t => t.frames.forEach((f, i) => { ids.push(f.id); byId.delete(f.id); if (f.tex) gl.deleteTexture(f.tex); if (f.sent && !f.tex && !f.dead) inflight--; }));
  const gone = new Set(ids); flows.forEach((f, k) => { if (gone.has(+k.split('-')[0])) { if (f.tex) gl.deleteTexture(f.tex); flows.delete(k); } }); worker.postMessage({ drop: ids });
}
function activate(v, keep) {
  const old = views.get(v.key); if (old && old !== v) freeView(old); views.set(v.key, v); V = v; tracks = v.tracks; t0 = v.t0; t1 = v.t1;
  if (!keep || cur < t0 || cur > t1) cur = v.key.startsWith('radar') ? cl(Date.now() - 30 * MIN, t0, t1) : t0;
  hold = 0; fade = 1; lastClock = ''; $('range').hidden = mode !== 'radar'; ticks(); legend(); enqueue(v); progress(); dirty = true;
}
async function refresh(silent, keep = silent) {
  if (!gl) return; const id = ++build, key = viewKey(), have = views.get(key); staged = null;
  if (!silent) { if (have && Date.now() - have.made < 12 * MIN && covers(have)) return activate(have, keep); tracks = []; V = null; dirty = true; progress(); legend(); }
  const found = await findSets(mode, ahead); if (id !== build) return;
  const v = makeView(key, found, Date.now());
  if (!v) { if (!silent) { failed = true; progress(); } return; }
  if (silent && V) { staged = v; enqueue(v); } else activate(v, keep);
}
function region() { if (!gl || !V || covers(V)) return; staged = null; const v = makeView(V.key, V.found, V.made); if (v) activate(v, true); }

/* ---------- Loading ---------- */
let queue = [], inflight = 0, failed = false;
const framesOf = v => v.tracks.flatMap(t => t.frames), done = f => f.tex || f.dead;
function enqueue(v) { const order = f => f.t >= cur - 16 * MIN ? f.t - cur : f.t - cur + 1e9; queue = framesOf(v).filter(f => !f.sent).sort((a, b) => order(a) - order(b)); pump(); }
const urlsFor = (f, t) => { const u = []; for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) u.push(f.url.replace('{z}', t.z).replace('{x}', t.x + c).replace('{y}', t.y + r)); return u; };
function pump() { while (inflight < 8 && queue.length) { const f = queue.shift(), t = f.track; f.sent = true; inflight++; worker.postMessage({ id: f.id, urls: urlsFor(f, t), cols: t.cols, rows: t.rows, sat: t.sat }); } }
worker.onmessage = e => {
  const m = e.data;
  if (m.flow) { const f = flows.get(m.flow); if (f) f.tex = texture(m.bw, m.bh, gl.RG16F, gl.RG, gl.FLOAT, new Float32Array(m.buf)); dirty = true; progress(); return; }
  const f = byId.get(m.id); if (!f) return;
  if (m.dead) f.dead = true; else { f.tex = m.sat ? texture(m.W, m.H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(m.buf)) : texture(m.W, m.H, gl.R8, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(m.buf)); f.w = m.W; f.h = m.H; }
  inflight--; pump(); link(f.track);
  if (staged && f.track.view === staged && framesOf(staged).every(done)) { const v = staged; staged = null; if (framesOf(v).some(x => x.tex)) activate(v, true); }
  if (f.track.view === V) { rail(); progress(); dirty = true; }
};
// The card covers the wait until playback can run. After that the timeline shows the rest filling in.
let ready = false;
function progress() {
  const all = V ? framesOf(V) : [], n = all.filter(done).length, total = all.length, dead = total && all.every(f => f.dead), finished = total && n === total;
  if (dead) failed = true; else if (V) failed = false;
  ready = !!V && !dead && (finished || n >= Math.min(12, total)) && !waiting();
  const card = $('loading'), what = NAMES[mode], pct = V ? Math.round(n / total * 100) : 0; card.hidden = ready && !failed; card.classList.toggle('bad', failed);
  $('loadT').textContent = failed ? `The ${what} feed is not answering` : `Loading ${what}`; $('loadN').textContent = failed ? 'Try again in a minute, or pick another layer.' : V ? `${n} of ${total} frames` : 'Finding the latest images'; $('loadB').style.width = Math.max(4, pct) + '%'; $('loadR').hidden = !failed;
  $('track').classList.toggle('busy', !finished && !failed); document.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('busy', b.dataset.m === mode && !ready && !failed)); $('play').classList.toggle('busy', !ready && !failed);
  $('status').textContent = ready && !finished ? `Playing while the rest loads, ${pct}%` : ready ? V.note : '';
  if (finished && !warmed && mode === 'radar') { warmed = true; warm(); }
}
// Once rain is in, quietly fetch the cloud images so that layer opens fast too.
async function warm() { const f = await findSets('ir', 0), v = f.sets[0]; if (!v.list.length) return; const { z, a, b } = bounds(v), px = (b.x - a.x) * .12, py = (b.y - a.y) * .12, x = Math.floor((a.x - px) / 256), y = Math.floor((a.y - py) / 256), t = { z, x, y, cols: Math.floor((b.x + px) / 256) - x + 1, rows: Math.floor((b.y + py) / 256) - y + 1 }; worker.postMessage({ warm: v.list.flatMap(i => urlsFor(i, t)) }); }
// Ask for motion between neighbors once both have arrived.
function link(t) {
  const g = t.frames.filter(f => !f.dead);
  for (let i = 0; i + 1 < g.length; i++) { const a = g[i], b = g[i + 1], key = a.id + '-' + b.id; if (a.tex && b.tex && !flows.has(key)) { flows.set(key, {}); const km = 156.5 * .83 / 2 ** t.z * 2, mins = (b.t - a.t) / MIN; worker.postMessage({ key, a: a.id, b: b.id, reach: mins / 60 * (t.sat ? 190 : 120) / km + 1 }); } }
}
function pair(t) { const g = t.frames.filter(f => !f.dead); let i = 0; while (i + 1 < g.length && g[i + 1].t <= cur) i++; return [g[i], g[i + 1]]; }
const waiting = () => tracks.some(t => { const [a, b] = pair(t); return (a && !a.tex) || (b && (!b.tex || !(flows.get(a.id + '-' + b.id) || {}).tex)); });

function draw() {
  if (!gl) return; const r = Math.min(devicePixelRatio || 1, 1.5), s = map.getSize(), W = Math.round(s.x * r), H = Math.round(s.y * r);
  if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; glc.style.width = s.x + 'px'; glc.style.height = s.y + 'px'; }
  L.DomUtil.setPosition(glc, map.containerPointToLayerPoint([0, 0]));
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  tracks.forEach(t => {
    let [a, b] = pair(t); if (!a || !a.tex) return; if (!b || !b.tex) b = a;
    const k = b === a ? 0 : cl((cur - a.t) / (b.t - a.t), 0, 1), fl = (flows.get(a.id + '-' + b.id) || {}).tex || zero;
    const p = map.project(map.containerPointToLatLng([0, 0]), t.z), q = map.project(map.containerPointToLatLng(s), t.z), w = t.cols * 256, h = t.rows * 256;
    [a.tex, b.tex, fl, lut].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    gl.uniform4f(U.box, (p.x - t.x * 256) / w, (p.y - t.y * 256) / h, (q.x - t.x * 256) / w, (q.y - t.y * 256) / h);
    gl.uniform1f(U.k, k); gl.uniform1f(U.op, t.op * fade); gl.uniform2f(U.size, a.w, a.h); gl.uniform1i(U.sat, t.sat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
}
map.on('zoomstart', () => glc.style.opacity = 0).on('zoomend', () => { glc.style.opacity = 1; region(); dirty = true; }).on('moveend', () => region()).on('move resize', () => dirty = true);

/* ---------- Timeline ---------- */
const pct = t => (t - t0) / (t1 - t0) * 100;
const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l14 8-14 8z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>' };
function setPlay(x) { playing = x; $('play').innerHTML = ICON[x ? 'pause' : 'play']; $('play').setAttribute('aria-label', x ? 'Pause' : 'Play'); fade = 1; hold = 0; dirty = true; }
function rail() { const k = $('rail'); k.textContent = ''; const g = tracks[0] ? tracks[0].frames : []; g.forEach((f, i) => { if (!f.tex) return; const e = el('i'), n = g[i + 1] ? g[i + 1].t : t1; e.style.left = pct(f.t) + '%'; e.style.width = pct(n) - pct(f.t) + .3 + '%'; e.style.background = f.future ? 'var(--now)' : 'var(--past)'; k.append(e); }); }
function ticks() {
  const k = $('ticks'); k.textContent = ''; const span = (t1 - t0) / HR, wide = k.clientWidth > 520, st = span > 10 ? (wide ? 2 : 4) : wide ? 1 : 2;
  for (let t = Math.ceil(t0 / HR) * HR; t <= t1; t += HR) { if (+fH24(t) % st) continue; const p = pct(t); if (p < 2 || p > 98) continue; const e = el('span', '', fHr(t)); e.style.left = p + '%'; k.append(e); }
  const n = pct(Date.now()); $('nowline').style.left = n + '%'; $('nowline').hidden = n < 0 || n > 100; bars(); rail();
}
const rainColor = r => r < .1 ? '#5ca8cd' : r < .3 ? '#34be6e' : r < .6 ? '#fadc32' : r < 1 ? '#ff9c20' : '#f03e28';
function bars() { const k = $('bars'); k.textContent = ''; if (!near) return; near.time.forEach((s, i) => { const t = s * 1000, v = near.precipitation[i]; if (!v || t <= Date.now() || t - 15 * MIN < t0 || t > t1 + MIN) return; const rate = v * 4, e = el('i'); e.style.left = `calc(${pct(t - 15 * MIN)}% + 1px)`; e.style.width = `calc(${pct(t) - pct(t - 15 * MIN)}% - 2px)`; e.style.height = cl(Math.sqrt(rate / 1.2) * 100, 8, 100) + '%'; e.style.background = rainColor(rate); k.append(e); }); }
function legend() {
  const g = $('legend'), ir = mode === 'ir'; g.hidden = mode === 'geo'; g.textContent = ''; const i = el('i'), p = el('p');
  i.style.background = `linear-gradient(90deg,${(ir ? ['#555', '#ddd', '#00c8f0', '#0a2bb0', '#00e600', '#ffee00', '#ff8a00'] : RAIN.slice(1, 10).map(c => `rgb(${c.slice(1, 4)})`)).join()})`;
  (ir ? ['Low clouds', 'High storm clouds'] : ['Light', 'Moderate', 'Heavy']).forEach(x => p.append(el('span', '', x))); g.append(i, p);
}
let lastClock = '', lastHour = 0;
function hud() {
  $('scrub').value = pct(cur) * 10; const c = fClock(Math.round(cur / (5 * MIN)) * 5 * MIN);
  if (c !== lastClock) {
    lastClock = c; $('clock').textContent = c; const now = Date.now(), fu = cur > now, d = Math.round(Math.abs(cur - now) / MIN / 5) * 5, s = d >= 60 ? `${Math.floor(d / 60)} h${d % 60 ? ' ' + d % 60 + ' min' : ''}` : d + ' min';
    $('kind').className = fu ? 'f' : ''; $('kind').textContent = d < 5 ? 'Now' : fu ? `Forecast, in ${s}` : `Measured, ${s} ago`; $('scrub').setAttribute('aria-valuetext', c);
    const i = near ? near.time.findIndex(x => x * 1000 >= cur) : -1, r = i < 0 ? null : near.precipitation[i] * 4; $('here').textContent = r == null || !fu ? '' : r < .01 ? 'Dry at your spot' : `${r < .1 ? 'Light' : r < .3 ? 'Moderate' : r < 1 ? 'Heavy' : 'Very heavy'} rain at your spot`; values(); mark();
  }
  const h = Math.floor(cur / HR); if (h !== lastHour) { lastHour = h; chips(); }
}

/* ---------- Wind flow and city labels ---------- */
const LATS = [31.8, 32.6, 33.4, 34.2, 35, 35.8, 36.6], LONS = [-122.5, -121.4, -120.3, -119.2, -118.1, -117, -115.9, -114.8];
const CITY = [['Los Angeles', 34.05, -118.24], ['Santa Barbara', 34.42, -119.7], ['Santa Clarita', 34.39, -118.54], ['Palmdale', 34.58, -118.12], ['San Bernardino', 34.11, -117.29], ['Irvine', 33.68, -117.83], ['Palm Springs', 33.83, -116.55], ['San Diego', 32.72, -117.16], ['Bakersfield', 35.37, -119.02], ['Barstow', 34.9, -117.02], ['Oxnard', 34.2, -119.18], ['Avalon', 33.34, -118.33]];
const OM = 'https://api.open-meteo.com/v1/forecast?timeformat=unixtime&wind_speed_unit=mph&temperature_unit=fahrenheit&precipitation_unit=inch&';
let grid = null, city = null, pt = null, near = null, models = null, loc = { lat: 33.77, lon: -118.19 };
const uv = (s, d) => [-s * Math.sin(d * Math.PI / 180), s * Math.cos(d * Math.PI / 180)];
async function loadCity() { try { city = (await getJSON(OM + `latitude=${CITY.map(x => x[1])}&longitude=${CITY.map(x => x[2])}&hourly=temperature_2m,wind_gusts_10m,precipitation&past_hours=5&forecast_hours=17`)).map(x => x.hourly); chips(); } catch (e) { } }
async function loadWind() { const g = LATS.flatMap(a => LONS.map(o => [a, o])); try { const w = await getJSON(OM + `latitude=${g.map(x => x[0])}&longitude=${g.map(x => x[1])}&hourly=wind_speed_10m,wind_direction_10m&past_hours=5&forecast_hours=17`); grid = { t: w[0].hourly.time.map(x => x * 1000), v: w.map(p => p.hourly.time.map((_, i) => uv(p.hourly.wind_speed_10m[i], p.hourly.wind_direction_10m[i]))) }; } catch (e) { $('status').textContent = 'Wind data is not answering right now.'; } }
const chipL = L.layerGroup().addTo(map);
function at(h, k, t) { if (!h) return null; const i = h.time.indexOf(Math.floor(t / HR) * 3600 + (k === 'precipitation' ? 3600 : 0)); return i < 0 ? null : h[k][i]; }
function chips() { chipL.clearLayers(); const m = $('chipS').value; if (!m || !city) return; CITY.forEach((c, i) => { const v = at(city[i], { t: 'temperature_2m', g: 'wind_gusts_10m', p: 'precipitation' }[m], cur); if (v == null) return; const w = m === 't' ? 38 : 64; L.marker([c[1], c[2]], { interactive: false, icon: L.divIcon({ className: 'chip', html: m === 't' ? Math.round(v) + '°' : m === 'g' ? Math.round(v) + ' mph' : v.toFixed(2) + ' in', iconSize: [w, 24], iconAnchor: [w / 2, 30] }) }).addTo(chipL); }); }
const wc = $('wind'), wx = wc.getContext('2d'); let windOn = false, parts = [];
function sizeWind() { const r = Math.min(devicePixelRatio || 1, 2); wc.width = wc.clientWidth * r; wc.height = wc.clientHeight * r; wx.setTransform(r, 0, 0, r, 0, 0); parts = []; }
map.on('movestart zoomstart', () => { wx.clearRect(0, 0, wc.width, wc.height); parts = []; });
function windAt(la, lo, f) { const y = cl((la - LATS[0]) / .8, 0, 5.999), x = cl((lo - LONS[0]) / 1.1, 0, 6.999), a = Math.floor(y), b = Math.floor(x), p = y - a, q = x - b, i = Math.floor(f), r = f - i, o = [0, 0]; [[a, b, (1 - p) * (1 - q)], [a, b + 1, (1 - p) * q], [a + 1, b, p * (1 - q)], [a + 1, b + 1, p * q]].forEach(([m, n, w]) => { const s = grid.v[m * 8 + n], u = s[i], v = s[Math.min(i + 1, s.length - 1)]; o[0] += w * (u[0] * (1 - r) + v[0] * r); o[1] += w * (u[1] * (1 - r) + v[1] * r); }); return o; }
function wind(dt) {
  if (!windOn || !grid) return; const W = wc.clientWidth, H = wc.clientHeight, N = Math.min(1000, W * H / 1100), f = cl((cur - grid.t[0]) / HR, 0, grid.t.length - 1);
  wx.globalCompositeOperation = 'destination-in'; wx.fillStyle = `rgba(0,0,0,${Math.exp(-dt * 2.6)})`; wx.fillRect(0, 0, W, H); wx.globalCompositeOperation = 'source-over';
  const nw = map.containerPointToLatLng([0, 0]), se = map.containerPointToLatLng([W, H]); wx.lineWidth = 1.2; wx.strokeStyle = document.documentElement.dataset.theme === 'light' ? 'rgba(20,45,65,.55)' : 'rgba(255,255,255,.55)'; wx.beginPath();
  while (parts.length < N) parts.push([Math.random() * W, Math.random() * H, Math.random() * 4]);
  parts.forEach(p => { const v = windAt(nw.lat + (se.lat - nw.lat) * p[1] / H, nw.lng + (se.lng - nw.lng) * p[0] / W, f); wx.moveTo(p[0], p[1]); p[0] += v[0] * dt * 2.6; p[1] += v[1] * dt * 2.6; wx.lineTo(p[0], p[1]); p[2] -= dt; if (p[2] < 0 || p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) { p[0] = Math.random() * W; p[1] = Math.random() * H; p[2] = 2 + Math.random() * 3; } }); wx.stroke();
}

/* ---------- Forecast for the chosen spot ---------- */
const pin = L.marker([loc.lat, loc.lon], { icon: L.divIcon({ className: 'pin', iconSize: [18, 18] }), alt: 'Your spot', keyboard: false }).addTo(map);
const MODELS = [['ncep_hrrr_conus', 'HRRR', '#6cc0ec', ''], ['ecmwf_ifs025', 'European', '#ff9a4d', '7 3'], ['ncep_gfs013', 'GFS', '#3cc49a', '2 3'], ['icon_global', 'German ICON', '#e889b5', '9 3 2 3']];
let placeId = 0;
function setPlace(la, lo, name, quiet) {
  const id = ++placeId, ok = () => id === placeId; loc = { lat: +la.toFixed(4), lon: +lo.toFixed(4) }; pin.setLatLng([la, lo]); const ll = `latitude=${loc.lat}&longitude=${loc.lon}`;
  if (!quiet) { $('place').textContent = name || `${la.toFixed(2)}, ${lo.toFixed(2)}`; $('headline').textContent = 'Checking the next few hours'; $('sub').textContent = ''; $('alertbar').textContent = ''; pt = near = models = null; bars(); }
  getJSON(OM + ll + '&minutely_15=precipitation&past_minutely_15=20&forecast_minutely_15=62&hourly=temperature_2m,wind_gusts_10m,precipitation&past_hours=5&forecast_hours=18').then(j => { if (!ok()) return; pt = j.hourly; near = j.minutely_15; lastClock = ''; bars(); headline(); }).catch(() => ok() && !quiet && ($('headline').textContent = 'The short-range forecast is not answering'));
  getJSON(OM + ll + '&hourly=precipitation&forecast_hours=49&models=' + MODELS.map(m => m[0])).then(j => { if (ok()) { models = j.hourly; drawChart(); } }).catch(() => ok() && ($('spread').textContent = 'The model comparison is not answering.'));
  loadAlerts(quiet);
  getJSON(`https://api.weather.gov/points/${loc.lat},${loc.lon}`).then(p => { const r = p.properties.relativeLocation; if (ok() && !name && r) $('place').textContent = `Near ${r.properties.city}, ${r.properties.state}`; return getJSON(p.properties.forecast); }).then(j => ok() && showDays(j.properties)).catch(() => ok() && ($('days').textContent = 'The NWS forecast did not load for this spot.'));
}
let alertSig = '';
function loadAlerts(quiet) {
  const id = placeId; if (!quiet) alertSig = '';
  getJSON(`https://api.weather.gov/alerts/active?point=${loc.lat},${loc.lon}`).then(j => {
    if (id !== placeId) return; const a = j.features.filter(f => !(Date.parse(f.properties.ends || f.properties.expires) < Date.now())), sig = 'x' + a.map(f => f.properties.id).join();
    if (sig !== alertSig) { alertSig = sig; showAlerts(a); }
  }).catch(() => { if (id === placeId && !quiet) $('alerts').textContent = 'Alerts did not load. Check weather.gov directly.'; });
}
function headline() {
  const now = Date.now() / 1000, a = near.time.map((t, i) => [t, near.precipitation[i] || 0]).filter(x => x[0] > now && x[0] <= now + 6 * 3600), wet = x => x[1] >= .004; if (!a.length) return;
  const away = t => { const d = Math.max(5, Math.round((t - 900 - now) / 300) * 5); return d < 60 ? `about ${d} minutes` : d < 90 ? 'about an hour' : `about ${Math.round(d / 30) / 2} hours`; };
  const total = a.reduce((s, x) => s + x[1], 0), peak = a.reduce((b, x) => x[1] > b[1] ? x : b, [0, 0]); let s;
  if (!a.some(wet)) s = 'Little or no rain for the next 6 hours'; else if (wet(a[0])) { const e = a.find((x, i) => !wet(x) && !(a[i + 1] && wet(a[i + 1]))); s = e ? `Raining, with a break in ${away(e[0])}` : 'Raining for the next 6 hours'; } else s = `Rain starts in ${away(a.find(wet)[0])}`;
  $('headline').textContent = s; $('sub').textContent = total >= .05 ? `About ${total.toFixed(1)} inches by ${fHr(a[a.length - 1][0] * 1000)}, heaviest around ${fHr(peak[0] * 1000)}.` : total > 0 ? `Only light amounts expected by ${fHr(a[a.length - 1][0] * 1000)}. Brief showers can arrive sooner.` : '';
}
function values() { const s = (i, k, f) => { const v = at(pt, k, cur); $(i).textContent = v == null ? '...' : f(v); }; s('vT', 'temperature_2m', v => Math.round(v) + '°F'); s('vG', 'wind_gusts_10m', v => Math.round(v) + ' mph'); s('vP', 'precipitation', v => v.toFixed(2) + ' in'); }
function showAlerts(a) {
  const b = $('alerts'), top = $('alertbar'), rank = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 }; b.textContent = top.textContent = ''; $('t-al').textContent = a.length ? `Alerts (${a.length})` : 'Alerts'; if (!a.length) { b.textContent = 'No active alerts for this spot.'; return; }
  const ps = a.map(x => x.properties).sort((x, y) => (rank[x.severity] ?? 4) - (rank[y.severity] ?? 4)), until = p => { const e = p.ends || p.expires; return e ? ` until ${fAlert(new Date(e))}` : ''; };
  const t = el('button', '', ps[0].event + until(ps[0]) + (ps.length > 1 ? `, and ${ps.length - 1} more` : '')); t.onclick = () => tab('t-al'); top.append(t);
  ps.forEach(p => { const d = el('details', /Extreme|Severe/.test(p.severity) ? 'sev' : ''); d.append(el('summary', '', p.event + until(p)), el('p', '', (p.description || '').replace(/([^\n])\n(?!\n|\*|-)/g, '$1 ')), el('p', '', (p.instruction || '').replace(/\n(?!\n)/g, ' '))); b.append(d); });
}
function glyph(s, dayTime) {
  const cloud = '<path d="M8 19a5 5 0 0 1 .6-10A6.5 6.5 0 0 1 21 10.500a4.300 4.300 0 0 1-.4 8.500z" fill="var(--dim)"/>', sun = dayTime ? '<circle cx="14" cy="14" r="6.500" fill="var(--now)"/>' : '<path d="M17 5a9 9 0 1 0 6 13A8 8 0 0 1 17 5z" fill="var(--now)"/>', small = `<g transform="translate(9 -1) scale(.62)">${sun}</g>`, drops = '<path d="M10 21.500l-1.500 4M15 21.500l-1.500 4M20 21.500l-1.500 4" stroke="var(--past)" stroke-width="2" stroke-linecap="round"/>';
  const rain = /rain|shower|drizzle/i.test(s), storm = /thunder/i.test(s), clear = /sunny|clear/i.test(s), partly = /partly|mostly|chance|then/i.test(s);
  return `<svg viewBox="0 0 28 28" aria-hidden="true">${storm ? cloud + '<path d="M15 18l-4 6h3l-1 4 5-6h-3l1-4z" fill="var(--now)"/>' : rain ? (clear ? small : '') + cloud + drops : clear && !/partly/i.test(s) ? sun : clear || partly ? small + cloud : cloud}</svg>`;
}
function showDays(p) { $('nwsT').textContent = 'Official National Weather Service forecast, updated ' + fClock(new Date(p.updateTime)) + '.'; const b = $('days'); b.textContent = ''; p.periods.filter(x => Date.parse(x.endTime) - Date.now() > HR).slice(0, 12).forEach(x => { const r = el('div', 'day'), g = el('span'), n = el('span', '', x.name); g.innerHTML = glyph(x.shortForecast + (/thunder/i.test(x.detailedForecast) ? ' thunder' : ''), x.isDaytime); const amt = (x.detailedForecast.match(/rainfall amounts (.*?) possible/i) || [])[1]; n.append(el('small', '', x.shortForecast + (amt ? '. Rain ' + amt : ''))); r.append(g, n, el('b', '', x.temperature + '°'), el('em', '', (x.probabilityOfPrecipitation.value ?? 0) + '%')); b.append(r); }); }
let CX = null;
function drawChart() {
  const s = $('chart'); if (!models) return; const n = models.time.length, A = MODELS.map(m => { const v = models['precipitation_' + m[0]] || [], o = [0]; let c = 0; for (let i = 1; i < n; i++) { if (v[i] == null) break; c += v[i]; o.push(c); } return o; });
  const mx = Math.max(.5, ...A.flat()) * 1.08, X = i => 30 + i / (n - 1) * 304, Y = v => 172 - v / mx * 160, st = mx > 5 ? 2 : mx > 2 ? 1 : mx > 1 ? .5 : .25; let h = '';
  for (let v = 0; v <= mx; v += st) h += `<line x1="30" x2="334" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="24" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--dim)">${+v.toFixed(2)}</text>`;
  [0, 24, 48].forEach(i => { if (i < n) h += `<text x="${X(i)}" y="191" text-anchor="${i ? i > 40 ? 'end' : 'middle' : 'start'}" font-size="11" fill="var(--dim)">${fDay(models.time[i] * 1000)}</text>`; });
  A.forEach((o, k) => h += `<polyline fill="none" stroke="${MODELS[k][2]}" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="${MODELS[k][3]}" points="${o.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/>`);
  s.innerHTML = h + '<line id="mk" y1="10" y2="172" stroke="var(--ink)" stroke-dasharray="3 3" visibility="hidden"/>'; CX = { A, X, n };
  const full = A.filter(o => o.length >= n - 2).map(o => o[o.length - 1]); $('spread').textContent = full.length ? `${['', 'One forecast model expects', 'Two forecast models expect', 'Three forecast models expect', 'Four forecast models expect'][full.length]} ${Math.min(...full).toFixed(1)} to ${Math.max(...full).toFixed(1)} inches over the next 48 hours. The wider the gap, the less certain it is.` : '';
  s.setAttribute('aria-label', 'Rain totals over 48 hours in inches: ' + A.map((o, k) => MODELS[k][1] + ' ' + o[o.length - 1].toFixed(1)).join(', ')); key();
}
function key(i) { if (!CX) return; const k = $('key'); k.textContent = ''; CX.A.forEach((o, m) => { const d = el('span'), b = el('i'), j = i == null ? o.length - 1 : i; b.style.background = MODELS[m][2]; d.append(b, `${MODELS[m][1]} ${j < o.length ? o[j].toFixed(1) + ' in' : 'ended'}${i == null && o.length < CX.n - 2 ? ` (${o.length - 1} h)` : ''}`); k.append(d); }); }
function mark(i) { const m = $('mk'); if (!m || !CX || !models) return; const x = i ?? (cur / 1000 - models.time[0]) / 3600; m.setAttribute('visibility', x >= 0 ? 'visible' : 'hidden'); m.setAttribute('x1', CX.X(x)); m.setAttribute('x2', CX.X(x)); }
$('chart').onpointermove = e => { if (!CX) return; const r = $('chart').getBoundingClientRect(), i = cl(Math.round(((e.clientX - r.left) / r.width * 344 - 30) / 304 * (CX.n - 1)), 0, CX.n - 1); mark(i); key(i); };
$('chart').onpointerleave = () => { mark(); key(); };

const warnL = L.layerGroup().addTo(map);
function warnings() { getJSON('https://api.weather.gov/alerts/active?area=CA').then(j => { warnL.clearLayers(); j.features.filter(f => f.geometry && !(Date.parse(f.properties.ends || f.properties.expires) < Date.now())).forEach(f => { const p = f.properties; L.geoJSON(f, { style: { color: /Tornado/.test(p.event) ? '#ff2d2d' : /Flood/.test(p.event) ? '#38e07b' : '#ffb84d', weight: 2.5, fillOpacity: .08 } }).bindTooltip(el('span', '', `${p.event} until ${fClock(new Date(p.ends || p.expires))}`), { sticky: true }).addTo(warnL); }); }).catch(() => { }); }

/* ---------- Controls ---------- */
const press = (sel, b) => document.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', x === b));
$('play').onclick = () => setPlay(!playing);
$('scrub').oninput = e => { setPlay(false); cur = t0 + e.target.value / 1000 * (t1 - t0); };
$('nowB').onclick = () => { setPlay(false); cur = cl(Date.now(), t0, t1); };
$('speed').onclick = () => { speed = speed === 4 ? .5 : speed * 2; $('speed').textContent = speed + 'x'; };
document.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { ahead = +b.dataset.h; press('[data-h]', b); refresh(false, true); });
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; press('[data-m]', b); failed = false; refresh(false); });
$('chipS').onchange = chips; $('themeS').onchange = e => setTheme(e.target.value);
$('windB').onchange = e => { windOn = e.target.checked; wx.clearRect(0, 0, wc.width, wc.height); if (windOn && !grid) loadWind(); };
const TABS = ['t-days', 't-tot', 't-al'];
function tab(id) { TABS.forEach(t => { const on = t === id; $(t).setAttribute('aria-selected', on); $(t).tabIndex = on ? 0 : -1; $($(t).getAttribute('aria-controls')).hidden = !on; }); }
TABS.forEach((t, i) => { $(t).onclick = () => tab(t); $(t).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = TABS[(i + d + 3) % 3]; tab(n); $(n).focus(); } }; });
map.on('click', e => { if ($('opts').open) $('opts').open = false; else setPlace(e.latlng.lat, e.latlng.lng); });
$('search').onsubmit = async e => {
  e.preventDefault(); const h = $('hits'), q = $('q').value.trim(); h.textContent = ''; if (!q) { h.textContent = 'Type a city name first.'; return; }
  try { const r = ((await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=8&countryCode=US&name=' + encodeURIComponent(q))).results || []).sort((a, b) => (b.admin1 === 'California') - (a.admin1 === 'California')); if (!r.length) h.textContent = 'No match found.'; r.slice(0, 4).forEach(x => { const n = `${x.name}, ${x.admin1 || ''}`, b = el('button', '', n); b.type = 'button'; b.onclick = () => { h.textContent = ''; $('q').value = ''; map.setView([x.latitude, x.longitude], 8); setPlace(x.latitude, x.longitude, n); }; h.append(b); }); } catch (e) { h.textContent = 'Search is not answering.'; }
};
$('geo').onclick = () => { if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { map.setView([p.coords.latitude, p.coords.longitude], 8); setPlace(p.coords.latitude, p.coords.longitude); }, () => $('hits').textContent = 'Location was not shared. Search for a city instead.'); };
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); setPlay(!playing); } });
addEventListener('resize', () => { sizeWind(); map.invalidateSize(); ticks(); });

function start() { setTheme($('themeS').value); refresh(false); setPlace(33.77, -118.19, 'Long Beach, California'); loadCity(); warnings(); setTimeout(() => { if (!baseOK) $('offline').hidden = false; }, 7000); }
$('loadR').onclick = () => { failed = false; runAsk = null; views.delete(viewKey()); refresh(false); };
$('retry').onclick = () => { $('offline').hidden = true; start(); };
sizeWind(); setPlay(playing); start(); if (!gl) $('status').textContent = 'This browser cannot draw the moving map (WebGL2 is off).';
setInterval(() => { if (document.visibilityState === 'visible') { refresh(true); loadCity(); setPlace(loc.lat, loc.lon, $('place').textContent, true); } }, 10 * MIN);

setInterval(() => { if (document.visibilityState === 'visible') { warnings(); loadAlerts(true); } }, 2 * MIN);

let prev = performance.now();
function loop(t) {
  const dt = Math.min(.25, Math.max(0, (t - prev) / 1000)); prev = t; const was = cur;
  if (playing && tracks.length) {
    if (hold > 0) { hold -= dt; if (hold < .35) fade = Math.max(0, hold / .35); if (hold <= 0) { cur = t0; fade = 0; } dirty = true; }
    else if (ready && !waiting()) { if (fade < 1) fade = Math.min(1, fade + dt * 3); cur += dt * speed * 15 * MIN; if (cur >= t1) { cur = t1; hold = 1.6; } }
  }
  if (cur !== was || dirty) { dirty = false; draw(); }
  if (V) hud(); if (!calm || playing) wind(dt); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
