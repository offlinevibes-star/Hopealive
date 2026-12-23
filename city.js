// The HopeAlive city: the gold towers of the logo, standing on their hill, in 3D.
// Every building stands for one impact figure and has one window for every person, community or scholarship.
// Plain WebGL 2 without a library, so the whole file is lighter than one photo.
//
//   const city = HopeCity.mount(element, { numbers: [700, 200, 7], time: 0 });
//   city.time(1, 2600)    move the day on: 0 sunrise, 0.4 day, 0.75 sunset, 1 night
//   city.lights(1, 2600)  switch the windows on, from none (0) to all (1)
//   "bare: 5" leaves out the trees further left than 5 steps, where text stands.
//   "standing: true" skips the moment in which the towers rise.
//   city.focus(2)         look at one building (its place in "numbers"), or null for the whole city
//   city.state()          where the city stands on the screen and what time it is there, for the next page
//   city.comeFrom(state)  start from there and move to this page's own place and time
//
// It returns null when the browser cannot show 3D. The page then keeps the still picture behind it.
(() => {
"use strict";

// Where the buildings stand, the largest figure first: steps to the right, and steps towards the visitor.
const PLACES = [[0, 0], [2.45, -.2], [-2.1, .9], [4.25, 1.1], [-4.05, 1.5], [5.95, 1.9], [-3.9, -1.9], [-5.9, .3]];
const TREES = [[-5.5, 2.3, .46], [-5.6, -.6, .74], [-2.9, 2.7, .4], [2.75, 2.6, .44], [7.3, .7, .66], [7.7, 2.3, .46], [-7.4, 1.3, .58], [9.4, .7, .6], [-1.4, -3, .8], [5.6, -1.7, .8], [-9.4, -.3, .7], [11.4, -.7, .72], [-11.6, .6, .56], [-14.2, -1.2, .7]];
const HILL = 46; // radius of the round hill
const MOST_LIGHTS = 1400;

// The colours through one day. Everything in between is mixed.
const DAY = [
  { at: 0, top: "#8fd0ec", middle: "#d3eef6", low: "#fff0cd", sun: "#fffdf4", glow: "#ffe7a8", lit: "#ffd676", shade: "#d9952b", roof: "#ffe7a6", ground: "#ffc64a", shadow: "#dc9a31", glass: "#b67820", leaf: "#7bb04c", leafShade: "#42803d", zinc: "#b9532f", zincShade: "#8d3b22", right: 4.7, up: 5.7, height: .34, shine: .9 },
  { at: .4, top: "#58b4e4", middle: "#a8dcf3", low: "#e9f7f6", sun: "#ffffff", glow: "#fff6d8", lit: "#ffdb82", shade: "#dfa03a", roof: "#ffedb8", ground: "#ffcb57", shadow: "#e0a23a", glass: "#bf842b", leaf: "#7cb84e", leafShade: "#478a42", zinc: "#c05a34", zincShade: "#974227", right: 5, up: 9.8, height: 1.05, shine: .7 },
  { at: .75, top: "#3c2c6b", middle: "#c2557a", low: "#ffa354", sun: "#fff0c9", glow: "#ff8f45", lit: "#f6a14f", shade: "#7d4732", roof: "#ffbd6b", ground: "#b96b31", shadow: "#6f3f2a", glass: "#3c2434", leaf: "#7a6a35", leafShade: "#3c3a30", zinc: "#a4452b", zincShade: "#5b2a24", right: 5.6, up: 1.5, height: .2, shine: 1 },
  { at: 1, top: "#141130", middle: "#2b2155", low: "#61385a", sun: "#ffb469", glow: "#8a4a5c", lit: "#7e5636", shade: "#3a273d", roof: "#8d6643", ground: "#463121", shadow: "#30221a", glass: "#231a2f", leaf: "#3f4a35", leafShade: "#262c2a", zinc: "#5b2f28", zincShade: "#33202a", right: 5.8, up: -4.5, height: .16, shine: .5 },
];
const DAWN = 1.3; // after the night the sun rises again: from 1 to 1.3 the night turns into the next morning
DAY.push({ ...DAY[0], at: DAWN });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
for (const hour of DAY) for (const key in hour) if (typeof hour[key] === "string") hour[key] = rgb(hour[key]);
const css = (color) => "rgb(" + color.map((v) => Math.round(v * 255)).join(" ") + ")";
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
function hourAt(at) {
  const time = at % DAWN, next = Math.max(1, DAY.findIndex((hour) => hour.at >= time)), a = DAY[next - 1], b = DAY[next];
  const t = Math.min(1, Math.max(0, (time - a.at) / (b.at - a.at))), hour = {};
  for (const key in a) hour[key] = mix(a[key], b[key], t);
  return hour;
}

// ---------- The buildings ----------
const world = (right, near) => [(right + near) * Math.SQRT1_2, (near - right) * Math.SQRT1_2];
const groundAt = (x, z) => Math.sqrt(HILL * HILL - x * x - z * z) - HILL;
const random = (seed) => { const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function plan(numbers) {
  const perLight = Math.max(1, Math.ceil(Math.max(1, ...numbers) / MOST_LIGHTS));
  const buildings = numbers
    .map((number, index) => ({ index, number, lights: Math.max(1, Math.round(number / perLight)) })).filter(({ number }) => number > 0)
    .sort((a, b) => b.lights - a.lights).slice(0, PLACES.length)
    .map(({ index, lights }, rank) => {
      const house = lights <= 12, cell = house ? .4 : lights <= 100 ? .27 : .2, storey = cell * 1.12, side = Math.ceil(lights / 2);
      const slender = house ? 1 : 1.35 + 2.2 * Math.min(1, Math.log10(lights) / 2.85);
      const columns = Math.max(house ? 2 : 3, Math.round(Math.sqrt(side * 1.12 / slender)));
      const floors = Math.ceil(side / columns), width = columns * cell + cell * .8;
      const slope = house ? 0 : width * .52, wall = floors * storey + storey * .9;
      const [x, z] = world(...PLACES[rank]);
      return { index, lights, house, cell, storey, columns, width, slope, wall, height: wall + slope + (house ? .1 : .16), x, z, base: groundAt(x, z) };
    });
  return { perLight, buildings };
}

function shapes(buildings, bare = 99) {
  const solid = [], windows = [], kinds = { wall: 0, roof: 1, leaf: 2, trunk: 3, zinc: 5 };
  const face = (points, kind, building) => {
    const [a, b, c] = points, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const size = Math.hypot(...n) || 1; n = n.map((v) => v / size);
    for (let i = 1; i + 1 < points.length; i++) for (const p of [points[0], points[i], points[i + 1]]) solid.push(...p, ...n, kind, building);
  };
  buildings.forEach((b, id) => {
    const h = b.width / 2, x0 = b.x - h, x1 = b.x + h, z0 = b.z - h, z1 = b.z + h, low = b.base - 1.2;
    // The corner nearest to the visitor is the highest, as in the logo.
    const top = b.base + b.height, near = top, sides = top - b.slope, far = top - 2 * b.slope, W = kinds.wall;
    face([[x1, low, z1], [x1, low, z0], [x1, sides, z0], [x1, near, z1]], W, id);
    face([[x0, low, z1], [x1, low, z1], [x1, near, z1], [x0, sides, z1]], W, id);
    face([[x0, low, z0], [x0, low, z1], [x0, sides, z1], [x0, far, z0]], W, id);
    face([[x1, low, z0], [x0, low, z0], [x0, far, z0], [x1, sides, z0]], W, id);
    if (!b.house) face([[x1, near, z1], [x1, sides, z0], [x0, far, z0], [x0, sides, z1]], kinds.roof, id);
    else { // a pitched roof with eaves
      const e = .12, r = b.width * .5, y = top - .02, m = b.z, R = kinds.zinc;
      face([[x0 - e, y, z1 + e], [x1 + e, y, z1 + e], [x1 + e, y + r, m], [x0 - e, y + r, m]], R, id);
      face([[x1 + e, y, z0 - e], [x0 - e, y, z0 - e], [x0 - e, y + r, m], [x1 + e, y + r, m]], R, id);
      face([[x1, y, z1], [x1, y, z0], [x1, y + r * .92, m]], W, id);
      face([[x0, y, z0], [x0, y, z1], [x0, y + r * .92, m]], W, id);
    }
    for (let n = 0; n < b.lights; n++) {
      const right = n % 2 === 0, k = n >> 1, column = k % b.columns, floor = (k / b.columns) | 0;
      const along = (column - (b.columns - 1) / 2) * b.cell, y = b.base + b.storey * (floor + .95);
      const late = .62 * floor / Math.max(1, Math.ceil(b.lights / 2 / b.columns)) + .38 * random(n + id * 97);
      windows.push(right ? x1 + .012 : b.x + along, y, right ? b.z - along : z1 + .012, right ? 0 : 1, b.cell * .3, b.storey * .32, id, late, random(n * 3.7 + id));
    }
  });
  TREES.forEach(([right, near, size], t) => {
    if (right < -bare) return;
    const [x, z] = world(right, near), y = groundAt(x, z), id = 15;
    if (buildings.some((b) => Math.abs(b.x - x) < b.width / 2 + size * .8 && Math.abs(b.z - z) < b.width / 2 + size * .8)) return;
    const ring = (radius, height, turn) => Array.from({ length: 6 }, (_, i) => { const a = (i + turn) * Math.PI / 3; return [x + Math.cos(a) * radius, y + height, z + Math.sin(a) * radius]; });
    const stem = ring(size * .1, 0, 0), stemTop = ring(size * .08, size * .9, 0);
    const rings = [ring(size * .3, size * .7, .2 + t), ring(size * .74, size * 1.12, .7 + t), ring(size * .66, size * 1.6, 1.2 + t), ring(size * .2, size * 1.98, 1.7 + t)];
    const band = (a, b, kind) => a.forEach((p, i) => { const j = (i + 1) % 6; face([p, b[i], b[j], a[j]], kind, id); });
    band(stem, stemTop, kinds.trunk); for (let i = 0; i < 3; i++) band(rings[i], rings[i + 1], kinds.leaf);
    face([...rings[3]].reverse(), kinds.leaf, id);
  });
  const casters = solid.length / 8, hill = [], point = (ring, spoke) => { const r = HILL * .93 * (ring / 44) ** 1.5, a = spoke / 72 * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, groundAt(x, z), z]; };
  for (let ring = 0; ring < 44; ring++) for (let spoke = 0; spoke < 72; spoke++) {
    const [a, b, c, d] = [point(ring, spoke), point(ring + 1, spoke), point(ring + 1, spoke + 1), point(ring, spoke + 1)];
    for (const p of [a, c, b, a, d, c]) hill.push(...p, p[0] / HILL, (p[1] + HILL) / HILL, p[2] / HILL, 4, 15);
  }
  return { solid: new Float32Array(solid.concat(hill)), casters, windows: new Float32Array(windows) };
}

// ---------- Drawing ----------
const BUILDING = `uniform float uRise[16]; uniform float uTall[16]; vec3 raised(vec3 p, float id) { int i = int(id + .5); return i > 14 ? p : p - vec3(0., (1. - uRise[i]) * uTall[i], 0.); }`;
const SOLID_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float kind; layout(location=3) in float id;
uniform mat4 uView, uLight; uniform float uBase[16]; out vec3 vN; out vec4 vLight; out float vKind, vUp; out vec2 vFar; ${BUILDING}
void main() { vec3 q = raised(p, id); vN = n; vKind = kind; vLight = uLight * vec4(q + n * .03, 1.); int i = int(id + .5); vUp = i > 14 ? 3. : q.y - uBase[i]; vFar = q.xz; gl_Position = uView * vec4(q, 1.); }`;
const SOLID_F = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec4 vLight; in float vKind, vUp; in vec2 vFar; out vec4 color;
uniform vec3 uSun, uLit, uShade, uRoof, uGround, uShadow, uLeaf, uLeafShade, uLow, uZinc, uZincShade; uniform vec2 uSize; uniform sampler2DShadow uMap;
float sunlight() { vec3 q = vLight.xyz * .5 + .5; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.; float s = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(uMap, vec3(q.xy + vec2(x, y) / 1100., q.z - .0016)); return s / 9.; }
void main() {
  float facing = dot(normalize(vN), uSun), sun = smoothstep(-.05, .55, facing) * sunlight(); vec3 c;
  if (vKind < .5) c = mix(uShade, uLit, sun) * mix(.8, 1., smoothstep(0., 1.5, vUp));
  else if (vKind < 1.5) c = mix(mix(uShade, uRoof, .45), uRoof, sun);
  else if (vKind < 2.5) c = mix(uLeafShade, uLeaf, smoothstep(-.4, .8, facing) * (.35 + .65 * sun));
  else if (vKind < 3.5) c = uShade * .7;
  else if (vKind > 4.5) c = mix(uZincShade, uZinc, .25 + .75 * sun);
  else { // the hill, with a path from the visitor to the tallest tower
    float far = length(vFar), right = (vFar.x - vFar.y) * .7071, near = (vFar.x + vFar.y) * .7071; c = mix(uShadow, uGround, .25 + .75 * sunlight()); float side = abs(right - 2.6 * sin((near - 1.2) * .26) * smoothstep(1.2, 9., near)) - (.3 + near * .022), edge = max(fwidth(side), .001);
    c = mix(c, mix(c, uRoof, .62), smoothstep(edge, -edge, side) * smoothstep(1., 1.8, near));
    c = mix(c, mix(uGround, uLow, .5), smoothstep(12., 32., far) * .5); c = mix(uGround, c, smoothstep(.0, .2, gl_FragCoord.y / uSize.y)); }
  color = vec4(c, 1.);
}`;
const WINDOW_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in float side; layout(location=2) in vec2 size; layout(location=3) in float id; layout(location=4) in float late; layout(location=5) in float mood;
uniform mat4 uView; uniform float uOn[16], uSeen[16], uHalo; out vec2 vAt; out float vOn, vMood; ${BUILDING}
void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; int i = int(id + .5); vAt = k; vMood = mood; vOn = smoothstep(late, late + .04, uOn[i] * 1.05) * uSeen[i];
  vec2 s = size * mix(1., 3.2, uHalo); vec3 q = raised(p, id) + (side < .5 ? vec3(uHalo * .02, k.y * s.y, -k.x * s.x) : vec3(k.x * s.x, k.y * s.y, uHalo * .02)); gl_Position = uView * vec4(q, 1.); if (uHalo > .5 && vOn < .01) gl_Position = vec4(2., 2., 2., 1.); }`;
const WINDOW_F = `#version 300 es
precision highp float; in vec2 vAt; in float vOn, vMood; uniform vec3 uGlass; uniform float uHalo, uNight; out vec4 color;
void main() { vec3 lamp = mix(vec3(1., .80, .42), vec3(1., .95, .74), vMood);
  if (uHalo > .5) { float d = max(0., 1. - length(vAt)); color = vec4(lamp * d * d * .17 * vOn * uNight, 0.); }
  else color = vec4(mix(uGlass, mix(uGlass, lamp, .35 + .65 * uNight), vOn), 1.); }`;
const SKY_V = `#version 300 es
out vec2 at; void main() { at = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(at, .9999, 1.); }`;
const SKY_F = `#version 300 es
precision highp float; in vec2 at; out vec4 color; uniform vec3 uTop, uMiddle, uLow, uDisc, uGlow; uniform vec2 uSunAt, uSize; uniform float uHorizon, uShine, uNight, uDiscSize;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  float up = (at.y - uHorizon) / (1. - uHorizon); vec3 c = mix(uMiddle, uTop, smoothstep(.12, 1., up));
  vec2 d = (at - uSunAt) * vec2(uSize.x / uSize.y, 1.); float far = length(d), unit = min(1., uSize.x / uSize.y);
  float glow = exp(-far * far / (.55 * unit)) * uShine; c = mix(c, uLow, clamp(smoothstep(.55, -.25, up) * mix(1., .25 + glow, uNight), 0., 1.)); c = mix(c, uGlow, clamp(glow * .62, 0., 1.));
  c = mix(c, uDisc, smoothstep(.004, -.004, far - uDiscSize) * (1. - uNight * .4));
  vec2 cell = floor(gl_FragCoord.xy / 2.); float star = step(.9992, hash(cell)); c += star * smoothstep(.7, 1., uNight) * smoothstep(.1, .7, up) * (.2 + .7 * hash(cell + 91.));
  color = vec4(c, 1.);
}`;

const multiply = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function lookFrom(eye, to) {
  const f = to.map((v, i) => v - eye[i]), fl = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / fl; });
  const s = [-f[2], 0, f[0]], sl = Math.hypot(...s); s.forEach((v, i) => { s[i] = v / sl; });
  const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]], dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s), -dot(u), dot(f), 1]);
}
const ease = (t) => 1 - (1 - t) ** 3;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function mount(host, options = {}) {
  const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "3D is not available");
    const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) { const name = gl.getActiveUniform(p, i).name.replace("[0]", ""); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  };
  let solid, glass, sky, shade;
  try {
    solid = program(SOLID_V, SOLID_F); glass = program(WINDOW_V, WINDOW_F); sky = program(SKY_V, SKY_F);
    shade = program(SOLID_V, "#version 300 es\nprecision mediump float; void main() {}");
  } catch (error) { console.warn("The 3D city could not start.", error); return null; }

  const city = plan((options.numbers && options.numbers.length ? options.numbers : [700, 300, 200, 50, 7, 5]).map((n) => Number(n) || 0));
  const { buildings } = city, made = shapes(buildings, options.bare), highest = Math.max(4, ...buildings.map((b) => b.height)) + .7;
  const layout = (data, stride, parts, instanced) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0; parts.forEach((size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4); if (instanced) gl.vertexAttribDivisor(i, 1); offset += size; });
    return vao;
  };
  const solidArray = layout(made.solid, 8, [3, 3, 1, 1]), windowArray = layout(made.windows, 9, [3, 1, 2, 1, 1, 1], true), empty = gl.createVertexArray();
  const MAP = 1024, map = gl.createTexture(), mapFrame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, MAP, MAP, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, mapFrame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // Everything that can change, with the value it is moving to.
  const still = calm(), standing = still || options.standing, seen = new Float32Array(16).fill(1), rise = new Float32Array(16).fill(standing ? 1 : 0), on = new Float32Array(16), tall = new Float32Array(16), base = new Float32Array(16);
  buildings.forEach((b, i) => { tall[i] = b.height + b.width; base[i] = b.base; });
  let time = options.time || 0, lights = options.lights || 0, focus = null, focusAmount = 0, focusAt = [0, 0, 0], turn = 0, turnTo = 0, lean = 0, leanTo = 0, spin = 0, scroll = 0, started = 0, running = 0, visible = false, last = 0, view = null, dead = false, ground = "", air = [];
  const moves = new Set(); // running changes: each is called with the time and says whether it is finished
  const change = (from, to, length, set) => { if (still || !length) { set(to); wake(); return; } const begin = performance.now(); const move = (now) => { const t = Math.min(1, (now - begin) / length); set(from + (to - from) * (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)); return t >= 1; }; move.kind = set.name; for (const other of moves) if (other.kind && other.kind === set.name) moves.delete(other); moves.add(move); wake(); };
  let size = [1, 1, 1];
  const measure = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (w * h))); size = [w, h, sharp]; canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); wake(); };

  // On the way from page to page the city stays: it starts where the visitor last saw it.
  let start = null, settled = 1;
  const setTime = function time_(v) { time = v; if (options.onTime) options.onTime(v % DAWN); }, setLights = function lights_(v) { lights = v; if (options.onLights) options.onLights(v); };
  function comeFrom(note) {
    const box = host.getBoundingClientRect(), to = options.time || 0;
    if (note.unit) { start = { x: note.x - box.left, y: note.y - box.top, unit: note.unit }; turn = note.turn; settled = 0; change(0, 1, 1200, function settle_(v) { settled = v; }); }
    time = note.time; lights = note.lights;
    change(note.time, to + (note.time > .7 && to < .7 ? DAWN : 0), 1700, setTime); change(note.lights, options.lights || 0, 1700, setLights);
  }
  function frame(w, h) {
    const own = ownFrame(w, h); if (settled >= 1) return own;
    return { x: mix(start.x / w * 2 - 1, own.x, settled), y: mix(1 - start.y / h * 2, own.y, settled), unit: mix(start.unit, own.unit, settled) };
  }

  // The visitor's text keeps its room: on a wide screen the city stands beside it, on a narrow one below it.
  function ownFrame(w, h) {
    const beside = options.beside !== undefined ? options.beside : w > 860, top = options.top ? options.top() : beside ? 84 : 24, y = beside ? -.46 : -.5, stand = (1 - y) / 2 * h;
    const unit = Math.max(10, Math.min((stand - top) / highest, beside ? w * .043 : w * .08)); // pixels for one step
    const clear = options.clear ? options.clear() : 0; // where the text ends: the towers stand to the right of it
    return { x: beside ? Math.min(1 - 13.4 * unit / w, Math.max(options.x || .4, (clear + 28 + 3.1 * unit) * 2 / w - 1)) : -.85 * unit / (w / 2), y, unit };
  }
  function draw(now) {
    const [w, h] = size, hour = hourAt(time), wide = frame(w, h);
    // The camera stands in front of the city's nearest corner, so two sides of every tower are visible, as in the logo.
    const angle = Math.PI / 4 + turn, distance = 34, rising = .15 + lean + scroll * .1, zoom = 1 + focusAmount * (w > 860 ? .3 : .16);
    const aim = [focusAt[0] * focusAmount, 0, focusAt[2] * focusAmount], eye = [aim[0] + Math.sin(angle) * Math.cos(rising) * distance, Math.sin(rising) * distance, aim[2] + Math.cos(angle) * Math.cos(rising) * distance];
    const near = 6, far = 90, fx = wide.unit * zoom * distance / (w / 2), fy = wide.unit * zoom * distance / (h / 2), px = wide.x, py = wide.y;
    const lens = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, -px, -py, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    view = multiply(lens, lookFrom(eye, aim));
    const sunHeight = hour.height + scroll * .35, sun = [Math.cos(sunHeight) * .9, Math.sin(sunHeight), -Math.cos(sunHeight) * .43], span = 11;
    const box = new Float32Array([1 / span, 0, 0, 0, 0, 1 / span, 0, 0, 0, 0, -1 / 26, 0, 0, 0, -.1, 1]), sunView = multiply(box, lookFrom([sun[0] * 24, sun[1] * 24 + 1.5, sun[2] * 24], [0, 1.5, 0]));

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const place = (s) => { gl.useProgram(s.p); gl.uniform1fv(s.at.uRise, rise); gl.uniform1fv(s.at.uTall, tall); if (s.at.uBase) gl.uniform1fv(s.at.uBase, base); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, mapFrame); gl.viewport(0, 0, MAP, MAP); gl.clear(gl.DEPTH_BUFFER_BIT);
    place(shade); gl.uniformMatrix4fv(shade.at.uView, false, sunView); gl.bindVertexArray(solidArray); gl.drawArrays(gl.TRIANGLES, 0, made.casters);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const clock = time % DAWN, night = clock > 1 ? 1 - (clock - 1) / (DAWN - 1) : Math.min(1, Math.max(0, (clock - .55) / .4)), whole = [canvas.width, canvas.height];
    place(solid); gl.uniformMatrix4fv(solid.at.uView, false, view); gl.uniformMatrix4fv(solid.at.uLight, false, sunView); gl.uniform3fv(solid.at.uSun, sun);
    for (const [name, value] of [["uLit", hour.lit], ["uShade", hour.shade], ["uRoof", hour.roof], ["uGround", hour.ground], ["uShadow", hour.shadow], ["uLeaf", hour.leaf], ["uLeafShade", hour.leafShade], ["uLow", hour.low], ["uZinc", hour.zinc], ["uZincShade", hour.zincShade]]) gl.uniform3fv(solid.at[name], value);
    gl.uniform2fv(solid.at.uSize, whole); gl.uniform1i(solid.at.uMap, 0); gl.bindVertexArray(solidArray); gl.drawArrays(gl.TRIANGLES, 0, made.solid.length / 8);

    place(glass); gl.uniformMatrix4fv(glass.at.uView, false, view); gl.uniform1fv(glass.at.uOn, on); gl.uniform1fv(glass.at.uSeen, seen); gl.uniform3fv(glass.at.uGlass, hour.glass); gl.uniform1f(glass.at.uNight, night); gl.uniform1f(glass.at.uHalo, 0);
    gl.bindVertexArray(windowArray); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, made.windows.length / 9);

    gl.useProgram(sky.p); for (const [name, value] of [["uTop", hour.top], ["uMiddle", hour.middle], ["uLow", hour.low], ["uDisc", hour.sun], ["uGlow", hour.glow]]) gl.uniform3fv(sky.at[name], value);
    gl.uniform2f(sky.at.uSunAt, wide.x + hour.right * wide.unit * zoom / (w / 2) - turn * .5, wide.y + (hour.up + scroll * 5) * wide.unit * zoom / (h / 2)); gl.uniform1f(sky.at.uDiscSize, wide.unit * zoom * 1.25 / (h / 2)); gl.uniform2fv(sky.at.uSize, whole); gl.uniform1f(sky.at.uHorizon, wide.y); gl.uniform1f(sky.at.uShine, hour.shine); gl.uniform1f(sky.at.uNight, night);
    gl.bindVertexArray(empty); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);

    if (night > 0 && lights > 0) { // the soft light around each lit window
      gl.useProgram(glass.p); gl.uniform1f(glass.at.uHalo, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(windowArray); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, made.windows.length / 9); gl.depthMask(true);
    }
    ground = css(hour.ground); air = [hour.top, hour.middle, hour.low]; (host.parentElement || host).style.setProperty("--ground", ground);
  }

  const spring = (value, to, dt, speed) => value + (to - value) * (1 - Math.exp(-dt * speed));
  function tick(now) {
    running = 0; if (dead || !visible) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let busy = false;
    if (!started) started = now;
    buildings.forEach((b, i) => { const t = standing ? 1 : Math.min(1, Math.max(0, (now - started - 120 - i * 130) / 1500)); rise[i] = ease(t); if (t < 1) busy = true; });
    for (const move of moves) { if (move(now)) moves.delete(move); busy = true; }
    turnTo = Math.max(-.68, Math.min(.68, turnTo + spin * dt)); spin *= Math.exp(-dt * 3);
    const before = [turn, lean, focusAmount]; turn = spring(turn, turnTo, dt, 7); lean = spring(lean, leanTo, dt, 5); focusAmount = spring(focusAmount, focus === null ? 0 : 1, dt, 4);
    buildings.forEach((b, i) => { on[i] = lights; const to = focus === null || focus === b.index ? 1 : .16; seen[i] = still ? to : spring(seen[i], to, dt, 6); if (Math.abs(seen[i] - to) > .004) busy = true; });
    if (still) { turn = turnTo; lean = leanTo; focusAmount = focus === null ? 0 : 1; }
    if (Math.abs(before[0] - turn) + Math.abs(before[1] - lean) + Math.abs(before[2] - focusAmount) > .0004 || Math.abs(spin) > .01) busy = true;
    draw(now); if (!canvas.isConnected) { host.append(canvas); if (options.onDraw) options.onDraw(); requestAnimationFrame(() => host.classList.add("city-on")); }
    if (busy) wake();
  }
  const wake = () => { if (!running && visible && !dead) { running = requestAnimationFrame(tick); } };

  // Which building is under the finger? The nearest one whose outline on the screen contains the point.
  const onScreen = (p) => { const c = [0, 1, 3].map((r) => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]); return [(c[0] / c[2] * .5 + .5) * size[0], (.5 - c[1] / c[2] * .5) * size[1], c[2]]; };
  function buildingAt(x, y) {
    let found = null; if (!view) return found;
    for (const b of buildings) {
      const h = b.width / 2, corners = [[-h, -h], [h, -h], [h, h], [-h, h]].flatMap(([dx, dz]) => [onScreen([b.x + dx, b.base, b.z + dz]), onScreen([b.x + dx, b.base + b.height, b.z + dz])]);
      const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]), pad = 8;
      if (x > Math.min(...xs) - pad && x < Math.max(...xs) + pad && y > Math.min(...ys) - pad && y < Math.max(...ys) + pad && (!found || corners[0][2] < found.far)) found = { index: b.index, far: corners[0][2] };
    }
    return found && found.index;
  }
  let drag = null;
  if (options.interactive !== false) {
    host.addEventListener("pointerdown", (e) => { if (e.target.closest("a,button,input,textarea")) return; drag = { x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false }; });
    host.addEventListener("pointermove", (e) => {
      const box = host.getBoundingClientRect();
      if (drag) { const dx = e.clientX - drag.last; if (Math.abs(e.clientX - drag.x) > 6) { drag.moved = true; host.classList.add("city-turned"); if (!host.hasPointerCapture(e.pointerId)) host.setPointerCapture(e.pointerId); } turnTo = Math.max(-.68, Math.min(.68, turnTo - dx * .005)); spin = -dx * .005 / Math.max(.008, (e.timeStamp - drag.at) / 1000) * .5; drag.last = e.clientX; drag.at = e.timeStamp; }
      else if (e.pointerType === "mouse" && !still) { turnTo = ((e.clientX - box.left) / box.width - .5) * -.34; leanTo = ((e.clientY - box.top) / box.height - .5) * .09; }
      wake();
    });
    const end = (e) => { if (drag && !drag.moved && e.type === "pointerup" && options.onPick) { const box = host.getBoundingClientRect(); options.onPick(buildingAt(e.clientX - box.left, e.clientY - box.top)); } drag = null; };
    host.addEventListener("pointerup", end); host.addEventListener("pointercancel", end);
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; canvas.remove(); host.classList.remove("city-on"); });
  new ResizeObserver(measure).observe(host);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = performance.now(); wake(); }, { rootMargin: "80px" }).observe(host);
  if (options.followScroll && !still) addEventListener("scroll", () => { const box = host.getBoundingClientRect(); if (box.bottom > 0) { scroll = Math.min(1, Math.max(0, -box.top / box.height)); wake(); } }, { passive: true });
  measure(); if (options.from) comeFrom(options.from);
  return {
    canvas, perLight: city.perLight, lit: buildings.map(({ index, lights: windows }) => ({ index, windows })),
    time(to, length) { change(time, to, length, setTime); },
    lights(to, length) { change(lights, to, length, setLights); },
    focus(index) { const b = buildings.find((item) => item.index === index); if (b) focusAt = [b.x, 0, b.z]; focus = b ? index : null; wake(); },
    get focused() { return focus; },
    comeFrom,
    state() {
      const box = host.getBoundingClientRect(), now = frame(box.width, box.height), [top, middle, low] = air.map(css), note = { time: time % DAWN, lights, turn, ground, sky: `linear-gradient(${top},${middle} 45%,${low} 78%)` };
      return box.bottom < 60 ? note : { ...note, x: box.left + (1 + now.x) / 2 * box.width, y: box.top + (1 - now.y) / 2 * box.height, unit: now.unit };
    },
  };
}
window.HopeCity = { mount };
})();
