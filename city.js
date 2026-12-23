// The HopeAlive city: the gold towers of the logo on their hill, as a small world in 3D.
// Every building stands for one impact figure and has one window for every person, community or scholarship.
// Plain WebGL 2 without a library, so the whole file is lighter than one photo.
//
//   const city = await HopeCity.mount(element, { numbers: [700, 200, 7], time: 0 });
//   city.time(1, 2600)    move the day on: 0 sunrise, 0.4 day, 0.75 sunset, 1 night
//   city.lights(1, 2600)  switch the windows on, from none (0) to all (1)
//   city.focus(2)         look at one building (its place in "numbers"), or null for the whole city
//   city.state()          where the city stands on the screen and what time it is there, for the next page
//   city.comeFrom(state)  start from there and move to this page's own place and time
//   Options: "shot" is the place of the camera (turn, rise, zoom, aim), "standing: true" skips the moment
//   in which the towers rise, "bare: 5" leaves out what stands further left than 5 steps, where text is.
//
// It gives null when the device cannot show 3D, or only without a graphics chip, which is too slow. The page then shows its still picture.
(() => {
"use strict";

// Where the buildings stand, the largest figure first: steps to the right, and steps towards the visitor.
const PLACES = [[0, 0], [2.45, -.2], [-2.1, .9], [4.25, 1.1], [-4.05, 1.5], [5.95, 1.9], [-3.9, -1.9], [-5.9, .3]];
const TREES = [[-5.5, 2.6, .5], [3.95, 3.3, .42], [-7.3, 1.4, .6], [7.9, 2.5, .5], [-1.4, -3, .8], [5.6, -1.7, .8], [-10.2, 1.8, .74], [10.6, 1.4, .72], [-12.4, -.6, .8], [-4.6, 9.8, .8], [6.7, 9.6, .7], [13, -.8, .8], [-8.6, 10.6, .62], [9.6, 11, .9], [-16.6, 1.5, 1], [16.4, 3, 1]];
const PALMS = [[-6.2, -.7, 2.7, 1], [7.35, .5, 2.9, -1], [-8.9, .2, 2.2, -1], [9.3, -.4, 2.3, 1], [-5.3, 4.7, 1.9, -1], [4.5, 10.6, 2.1, 1], [-14, .6, 2.8, 1], [14.6, .4, 3, -1], [-6.9, 8.4, 2.3, 1]];
const LAMPS = [2.7, 4.8, 6.9, 10.9, 13.6, 17.2]; // along the path, on alternating sides
const HILL = 46; // radius of the round hill
const RIMS = [[8.7, .52], [13, .66], [19.2, .86], [27, 1.1]]; // its terraces: how far out each one ends, and how deep the step is
const MOST_LIGHTS = 1400;
const DOORS = ["#c2432a", "#fff6df", "#6a3d8f", "#2c7a4b", "#1d6a9c"];
const PAINTS = [...DOORS, "#2b211d", "#ffffff", "#2f5aa8", "#8a4fb0", "#6b4430", "#ffc64a", "#e4553a"]; // doors, then clothes, skin and the kite

// The colours through one day. Everything in between is mixed.
const DAY = [
  { at: 0, top: "#86cbea", middle: "#cfeaf3", low: "#ffeccb", sun: "#fffdf4", glow: "#ffe3a0", lit: "#ffd676", shade: "#d08a2a", roof: "#ffe9b0", ground: "#ffc95a", shadow: "#d8922f", glass: "#a86a1e", leaf: "#86b552", leafShade: "#3f7a41", zinc: "#c25a35", zincShade: "#8d3b22", hills: "#c4cf8c", far: "#cfe0cf", cloud: "#ffffff", right: 4.9, up: 5.9, height: .36, shine: .9 },
  { at: .4, top: "#4fb0e3", middle: "#a4dbf3", low: "#e6f6f4", sun: "#ffffff", glow: "#fff6d8", lit: "#ffdc86", shade: "#db9b36", roof: "#fff0c2", ground: "#ffcf66", shadow: "#dd9d38", glass: "#b1741f", leaf: "#84bd51", leafShade: "#43863f", zinc: "#c96039", zincShade: "#974227", hills: "#a5ca80", far: "#b3d9cf", cloud: "#ffffff", right: 5.2, up: 9.6, height: 1, shine: .7 },
  { at: .75, top: "#40306f", middle: "#c4597c", low: "#ffa65a", sun: "#fff0c9", glow: "#ff8f45", lit: "#f8a552", shade: "#81482f", roof: "#ffc173", ground: "#c07335", shadow: "#743f29", glass: "#4a2836", leaf: "#7d6c36", leafShade: "#40392f", zinc: "#ab472b", zincShade: "#5b2a24", hills: "#7c3f55", far: "#a4527a", cloud: "#ffb98f", right: 5.8, up: 1.5, height: .22, shine: 1 },
  { at: .86, top: "#1f1846", middle: "#4b2c6c", low: "#a34f66", sun: "#ffc27a", glow: "#a4506a", lit: "#8a5b45", shade: "#4a2c3f", roof: "#99705a", ground: "#5d3c2c", shadow: "#3a2624", glass: "#2b1d33", leaf: "#4d5038", leafShade: "#2c2f2d", zinc: "#6d342a", zincShade: "#3d232a", hills: "#43295a", far: "#5d3566", cloud: "#6b4377", right: 6, up: -2.2, height: .3, shine: .8 },
  { at: 1, top: "#0f0d29", middle: "#221c4d", low: "#46306a", sun: "#ffb469", glow: "#5b4a86", lit: "#8c7480", shade: "#33263f", roof: "#a8909a", ground: "#4a3730", shadow: "#291f24", glass: "#1f1830", leaf: "#4b6052", leafShade: "#212b32", zinc: "#6a3d3c", zincShade: "#33222e", hills: "#231c45", far: "#2f2659", cloud: "#34295f", right: 6, up: -6, height: .92, shine: .5 },
];
const DAWN = 1.3; // after the night the sun rises again: from 1 to 1.3 the night turns into the next morning
DAY.push({ at: 1.16, top: "#6f8fd0", middle: "#f0b7a6", low: "#ffd9a6", sun: "#fff3d0", glow: "#ffb98a", lit: "#eeb07a", shade: "#8f5a45", roof: "#ffd9a8", ground: "#d99a5b", shadow: "#94583c", glass: "#6d4038", leaf: "#7d9a58", leafShade: "#3d5e44", zinc: "#b4553a", zincShade: "#733530", hills: "#a98f8c", far: "#c9a3a6", cloud: "#ffd9c9", right: 4.9, up: .6, height: .3, shine: 1 });
DAY.push({ ...DAY[0], at: DAWN });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
for (const hour of DAY) for (const key in hour) if (typeof hour[key] === "string") hour[key] = rgb(hour[key]);
const css = (color) => "rgb(" + color.map((v) => Math.round(v * 255)).join(" ") + ")";
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function hourAt(at) {
  const time = at % DAWN, next = Math.max(1, DAY.findIndex((hour) => hour.at >= time)), a = DAY[next - 1], b = DAY[next];
  const t = Math.min(1, Math.max(0, (time - a.at) / (b.at - a.at))), hour = {};
  for (const key in a) hour[key] = mix(a[key], b[key], t);
  hour.night = time > 1 ? 1 - (time - 1) / (DAWN - 1) : smooth(.6, .95, time);
  hour.moon = 8.7 * smooth(.82, 1, time) - 12 * smooth(1.1, DAWN, time) - 3 * (1 - smooth(.8, .84, time)); // how high the moon stands
  return hour;
}

// ---------- The hill ----------
const world = (right, near) => [(right + near) * Math.SQRT1_2, (near - right) * Math.SQRT1_2];
const seenFrom = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2];
const rim = (k, angle) => RIMS[k][0] * (1 + .06 * Math.sin(3 * angle + k * 1.7) + .03 * Math.sin(5 * angle + k * 2.9));
const round = (x, z) => Math.sqrt(Math.max(0, HILL * HILL - x * x - z * z)) - HILL;
const groundAt = (x, z) => { const far = Math.hypot(x, z), angle = Math.atan2(z, x); return RIMS.reduce((y, [, deep], k) => far > rim(k, angle) ? y - deep : y, round(x, z)); };
const pathAt = (near) => 2.6 * Math.sin((near - 1.2) * .26) * smooth(1.2, 9, near); // steps to the right
const random = (seed) => { const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
// Where the path meets the edge of a terrace there are stairs.
const STAIRS = RIMS.slice(0, 3).map(([, deep], k) => { let near = 2; while (near < 30) { const [x, z] = world(pathAt(near), near); if (Math.hypot(x, z) > rim(k, Math.atan2(z, x))) break; near += .02; } return { near, deep, long: .3 * (k + 5) }; });
const footing = (x, z) => { // walking height: the stairs are a slope for small feet
  const near = seenFrom(x, z)[1]; let y = round(x, z);
  for (const stair of STAIRS) y -= stair.deep * Math.min(1, Math.max(0, (near - stair.near) / stair.long));
  return y;
};

// ---------- The buildings ----------
function plan(numbers) {
  const perLight = Math.max(1, Math.ceil(Math.max(1, ...numbers) / MOST_LIGHTS));
  const buildings = numbers
    .map((number, index) => ({ index, number, lights: Math.max(1, Math.round(number / perLight)) })).filter(({ number }) => number > 0)
    .sort((a, b) => b.lights - a.lights).slice(0, PLACES.length)
    .map(({ index, lights }, rank) => {
      const house = lights <= 12, cell = house ? .4 : lights <= 100 ? .27 : .2, storey = cell * 1.12, side = Math.ceil(lights / 2);
      const slender = house ? 1 : 1.35 + 2.2 * Math.min(1, Math.log10(lights) / 2.85);
      const columns = Math.max(house ? 2 : 3, Math.round(Math.sqrt(side * 1.12 / slender)));
      const floors = Math.ceil(side / columns), width = columns * cell + cell * .8, hall = house ? .64 : .74; // the hall is the ground floor with the door
      const slope = house ? 0 : width * .52, wall = hall + floors * storey + storey * .7;
      const [x, z] = world(...PLACES[rank]);
      return { index, lights, house, cell, storey, columns, width, slope, wall, hall, height: wall + slope + (house ? .1 : .16), x, z, base: groundAt(x, z) };
    });
  return { perLight, buildings };
}

// ---------- The front doors, and the ways that lead to them ----------
const HALF_DOOR = .2, ROOM = .55, OUT_OF_SIGHT = 22; // how far the room behind a door goes in, and how far down the path nobody can be seen any more
const doorOf = (b) => ({ x: b.x + b.width / 2, z: b.z, low: b.base + .05, high: b.base + (b.house ? .63 : .69) }); // on the sunny side
function ways(buildings) {
  const things = [...TREES, ...PALMS, ...LAMPS.map((near, i) => [pathAt(near) + (i % 2 ? .82 : -.82), near]), FLYER].map(([right, near]) => world(right, near)).filter(([x, z]) => Math.hypot(x, z) < 10); // those on the top of the hill
  const free = ([x, z], room = .26) => buildings.every((b) => Math.max(Math.abs(b.x - x), Math.abs(b.z - z)) > b.width / 2 + room) && things.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > .3) && Math.hypot(x, z) < rim(0, Math.atan2(z, x)) - .3;
  const between = (a, b, step = .15) => { const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: parts }, (_, i) => mix(a, b, i / parts)); };
  // For every door the shortest way that touches no building, tree or lamp. A door without one stays closed.
  const doors = buildings.flatMap((b, id) => {
    const door = doorOf(b); let best = null;
    for (let leave = 2.4; leave < 8.2; leave += .2) for (const front of [.85, .62, .45]) {
      const from = world(pathAt(leave), leave), to = [door.x + front, door.z], long = Math.hypot(to[0] - from[0], to[1] - from[1]) + front - leave - front * .4;
      if ((!best || long < best.long) && [...between(from, to), to].every((p) => free(p))) best = { id, tower: !b.house, long, leave, points: [from, to, [door.x, door.z], [door.x - 1.6, door.z]] };
    }
    return best || [];
  });
  const main = (a, b) => { const steps = Math.ceil(Math.abs(b - a) / .15); return Array.from({ length: steps }, (_, i) => { const near = a + (b - a) * i / steps; return world(pathAt(near), near); }); };
  const lengths = (points) => { let sum = 0; return points.map((p, i) => i ? sum += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0); };
  // From door to door people take short cuts wherever the ground is free.
  const taut = (route) => { const cut = []; for (let i = 0, j; i < route.length - 1; i = j) { j = route.length - 1; while (j > i + 1 && !between(route[i], route[j]).every((p) => free(p, .4))) j--; cut.push(...between(route[i], route[j])); } return [...cut, route.at(-1)].reverse(); };
  // One line to a door, from another door or from far down the path. Its corners are round, but it meets a door straight on.
  const line = (from, to) => {
    const branch = ({ points: [a, b] }) => [...between(a, b), b], inwards = ({ points: [, b, c, d] }) => [...between(b, c, .05), ...between(c, d), d];
    const rough = (from ? [...inwards(from).reverse(), ...taut(taut([...branch(from).reverse(), ...main(from.leave, to.leave), ...branch(to)])), ...inwards(to)] : [...main(OUT_OF_SIGHT, to.leave), ...branch(to), ...inwards(to)])
      .filter(([x, z], i, all) => !i || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > .01), along = lengths(rough);
    const sill = ({ points }) => rough.reduce((best, p, i) => { const far = (q) => Math.hypot(q[0] - points[2][0], q[1] - points[2][1]); return far(p) < far(rough[best]) ? i : best; }, 0), start = from ? sill(from) : 0, end = sill(to);
    const points = rough.map((p, i) => {
      const reach = Math.min(.9, from ? Math.max(0, along[i] - along[start]) * .8 : .9, Math.max(0, along[end] - along[i]) * .8), around = rough.filter((_, k) => Math.abs(along[k] - along[i]) <= reach);
      return [0, 1].map((axis) => around.reduce((sum, q) => sum + q[axis], 0) / around.length);
    }), length = lengths(points);
    return { points, along: length, long: length.at(-1), first: from ? length[start] : null, last: length[end], lane: from ? .08 : .23 };
  };
  return { doors, line, ends: Math.min(...doors.map(({ leave }) => leave), 8) };
}
// The second in which the first one of them goes in through the main door. The city opens four seconds earlier, see "lived".
const FIRST = 24;
// Who walks where: from (null is far down the path, -1 the last door), to, and whether it is a grown-up, who needs the higher door of a tower.
const PLANS = [[-2, 0], [null, 0, true], [null, 1, true], [null, 0], [null, 1], [-1, 0], [null, 2], [null, 0, true], [null, 3]];
function people({ doors, line }) {
  if (!doors.length) return { folk: [], day: 1 };
  const towers = doors.filter(({ tower }) => tower), folk = PLANS.map(([from, to, wish], i) => {
    const grown = wish && towers.length > 0, list = grown ? towers : doors, goal = list[to % list.length], home = from === null || doors.length + from <= 0 ? null : doors[doors.length + from];
    return { way: line(home, goal), home: home && home.id, goal: goal.id, grown, speed: grown ? .56 : .5, size: grown ? .95 : .74 + .06 * (i % 3) };
  });
  // One timetable for everybody. Two people never meet in a doorway, nobody walks through somebody else, and there are no crowds.
  const day = Math.max(...folk.map(({ way, speed }) => (2 * way.long + 4) / speed)), parts = 440, placed = [];
  for (const one of folk) {
    const { way, home, goal, speed } = one; one.stay = home === null ? 3.4 : day * speed / 2 - way.long;
    const back = (s) => 2 * way.long + one.stay - s, meets = [[goal, way.last], [goal, back(way.last)], ...(home === null ? [["up", way.long / 2], ["down", back(way.long / 2)]] : [[home, way.first], [home, back(way.first)]])].map(([place, s]) => [place, s / speed / day * parts]);
    const steps = Array.from({ length: parts }, (_, k) => { const spot = whereabouts(one, day * k / parts); return spot && !spot.inside ? spot : null; });
    const apart = (start) => Math.min(parts, ...placed.flatMap((other) => other.meets.flatMap(([place, at]) => meets.filter(([mine]) => mine === place).map(([, t]) => { const gap = Math.abs(t - start - at + other.start) % parts; return Math.min(gap, parts - gap); }))));
    const touches = (start) => placed.some((other) => steps.some((_, k) => { const a = steps[(k + start) % parts], b = other.steps[(k + other.start) % parts]; return a && b && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < .073; }));
    const starts = Array.from({ length: 110 }, (_, k) => [k * 4, apart(k * 4)]).sort((a, b) => b[1] - a[1]), [start] = starts.find(([k]) => !touches(k)) || starts[0];
    one.start = day * start / parts + folk[0].way.last / folk[0].speed - FIRST; placed.push({ meets, steps, start });
  }
  return { folk, day };
}
// Where somebody is: on the way there, inside for a while, on the way back, and at home for a while. Behind a door the distance to it is below 0.
function whereabouts({ way: { points, along, long, first, last, lane }, home, stay, speed }, clock) {
  let at = clock * speed, ahead = 1; if (at > long + stay) { at = 2 * long + stay - at; ahead = -1; } if (at > long || at < 0) return null;
  const spot = (s) => { let i = 0, k = along.length - 1; while (k - i > 1) { const half = (i + k) >> 1; if (along[half] < s) i = half; else k = half; } return mix(points[i], points[k], Math.min(1, Math.max(0, (s - along[i]) / (along[k] - along[i] || 1)))); };
  const toGoal = last - at, toHome = home === null ? 99 : at - first, near = Math.min(toGoal, toHome), [x, z] = spot(at), [bx, bz] = spot(at - .3), [cx, cz] = spot(at + .3);
  const angle = Math.atan2(cz - bz, cx - bx) + (ahead > 0 ? 0 : Math.PI), beside = lane * smooth(.3, 3, near); // everybody keeps to the right
  return { at, ahead, toGoal, toHome, near, angle, inside: near < -.15 - ROOM, ground: footing(x, z), x: x - Math.sin(angle) * beside, z: z + Math.cos(angle) * beside };
}

// What the surfaces are made of. The numbers are used again in the drawing program below.
const MADE = { wall: 0, roof: 1, leaf: 2, trunk: 3, hill: 4, zinc: 5, edge: 6, stone: 7, lamp: 8, paint: 9, path: 30, inside: 31 };
const FIXED = 15; // things with this number stand from the start, all others rise out of the hill
function builder(list) {
  const face = (points, made, id = FIXED, inside) => {
    const [a, b, c] = points, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const size = Math.hypot(...n) || 1, turn = inside && n.reduce((sum, v, i) => sum + v * (a[i] - inside[i]), 0) < 0 ? -1 : 1; n = n.map((v) => v / size * turn);
    for (let i = 1; i + 1 < points.length; i++) for (const p of [points[0], points[i], points[i + 1]]) list.push(p[0], p[1], p[2], n[0], n[1], n[2], made, id);
  };
  // A block that stands on (x, z) and looks along "angle". It can grow narrower towards the top.
  const block = (x, z, angle, wide, deep, low, high, made, id, narrow = 1, shift = [0, 0]) => {
    const c = Math.cos(angle), s = Math.sin(angle), at = (i, j, y, k, move) => [x + move[0] + (i * wide * c - j * deep * s) * k, y, z + move[1] + (i * wide * s + j * deep * c) * k];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], foot = corners.map(([i, j]) => at(i, j, low, 1, [0, 0])), head = corners.map(([i, j]) => at(i, j, high, narrow, shift)), inside = [x + shift[0] / 2, (low + high) / 2, z + shift[1] / 2];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([foot[i], foot[j], head[j], head[i]], made, id, inside); }
    face(head, made, id, inside);
  };
  const ring = (x, y, z, radius, sides, turn = 0) => Array.from({ length: sides }, (_, i) => { const a = (i + turn) * Math.PI * 2 / sides; return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius]; });
  const band = (a, b, made, id) => { const middle = [0, 1, 2].map((i) => [...a, ...b].reduce((sum, p) => sum + p[i], 0) / (a.length + b.length)); a.forEach((p, i) => { const j = (i + 1) % a.length; face([p, b[i], b[j], a[j]], made, id, middle); }); };
  return { face, block, ring, band };
}

function shapes(buildings, bare = 99, { doors, line } = ways(buildings)) {
  const solid = [], windows = [], { face, block, ring, band } = builder(solid);
  buildings.forEach((b, id) => {
    const h = b.width / 2, x0 = b.x - h, x1 = b.x + h, z0 = b.z - h, z1 = b.z + h, low = b.base - 1.2;
    // The corner nearest to the visitor is the highest, as in the logo.
    const top = b.base + b.height, near = top, sides = top - b.slope, far = top - 2 * b.slope, W = MADE.wall;
    // The sunny wall has an opening for the front door, and behind it is a room, so that people really walk in.
    const door = doorOf(b), wide = HALF_DOOR, [za, zb] = [b.z - wide, b.z + wide], deep = x1 - ROOM, up = (z) => mix(sides, near, (z - z0) / b.width);
    for (const [from, to] of [[z1, zb], [zb, za], [za, z0]]) face([[x1, door.high, from], [x1, door.high, to], [x1, up(to), to], [x1, up(from), from]], W, id);
    for (const [from, to] of [[z1, zb], [za, z0]]) face([[x1, low, from], [x1, low, to], [x1, door.high, to], [x1, door.high, from]], W, id);
    for (const z of [za, zb]) face([[deep, door.low, z], [x1, door.low, z], [x1, door.high, z], [deep, door.high, z]], MADE.inside, id, [x1, 0, z * 2 - b.z]);
    for (const y of [door.low, door.high]) face([[deep, y, za], [x1, y, za], [x1, y, zb], [deep, y, zb]], MADE.inside, id, [b.x, y * 2 - door.low - .3, b.z]);
    face([[deep, door.low, za], [deep, door.low, zb], [deep, door.high, zb], [deep, door.high, za]], MADE.inside, id);
    face([[x0, low, z1], [x1, low, z1], [x1, near, z1], [x0, sides, z1]], W, id);
    face([[x0, low, z0], [x0, low, z1], [x0, sides, z1], [x0, far, z0]], W, id);
    face([[x1, low, z0], [x0, low, z0], [x0, far, z0], [x1, sides, z0]], W, id);
    if (!b.house) face([[x1, near, z1], [x1, sides, z0], [x0, far, z0], [x0, sides, z1]], MADE.roof, id);
    else { // a pitched roof with eaves
      const e = .14, r = b.width * .52, y = top - .03, m = b.z, R = MADE.zinc;
      face([[x0 - e, y, z1 + e], [x1 + e, y, z1 + e], [x1 + e, y + r, m], [x0 - e, y + r, m]], R, id);
      face([[x1 + e, y, z0 - e], [x0 - e, y, z0 - e], [x0 - e, y + r, m], [x1 + e, y + r, m]], R, id);
      face([[x1, y, z1], [x1, y, z0], [x1, y + r * .9, m]], W, id);
      face([[x0, y, z0], [x0, y, z1], [x0, y + r * .9, m]], W, id);
    }
    // A step and a frame. The door itself swings, so it is drawn with the people.
    block(x1 + .115, b.z, 0, .115, wide * 1.45, low, door.low, MADE.stone, id);
    for (const side of [-1, 1]) block(x1 + .03, b.z + side * (wide + .035), 0, .03, .035, door.low, door.high, MADE.stone, id);
    block(x1 + .035, b.z, 0, .035, wide + .085, door.high, door.high + .07, MADE.stone, id);
    for (let n = 0; n < b.lights; n++) {
      const right = n % 2 === 0, k = n >> 1, column = k % b.columns, floor = (k / b.columns) | 0;
      const along = (column - (b.columns - 1) / 2) * b.cell, y = b.base + b.hall + b.storey * (floor + .62);
      const late = .62 * floor / Math.max(1, Math.ceil(b.lights / 2 / b.columns)) + .38 * random(n + id * 97);
      windows.push(right ? x1 + .012 : b.x + along, y, right ? b.z - along : z1 + .012, right ? 0 : 1, b.cell * .31, b.storey * .35, id, late, random(n * 3.7 + id));
    }
  });
  const free = (x, z, room) => !buildings.some((b) => Math.abs(b.x - x) < b.width / 2 + room && Math.abs(b.z - z) < b.width / 2 + room);
  TREES.forEach(([right, near, size], t) => {
    const [x, z] = world(right, near), y = groundAt(x, z), id = 8 + t % 6; if (right < -bare || !free(x, z, size * .8)) return;
    band(ring(x, y - .1, z, size * .1, 6), ring(x, y + size * .9, z, size * .08, 6), MADE.trunk, id);
    const rings = [[.3, .66, .2], [.76, 1.08, .7], [.7, 1.56, 1.2], [.26, 1.96, 1.7]].map(([radius, up, turn]) => ring(x, y + size * up, z, size * radius, 7, turn + t));
    for (let i = 0; i < 3; i++) band(rings[i], rings[i + 1], MADE.leaf, id);
    face(rings[3], MADE.leaf, id, [x, y, z]);
  });
  PALMS.forEach(([right, near, tall, bend], t) => { // the oil palm of the south-east
    const [x, z] = world(right, near), y = groundAt(x, z), id = 8 + (t * 5 + 2) % 6; if (right < -bare || !free(x, z, .4)) return;
    const [bx, bz] = world(bend * tall * .16, 0), at = (k) => [x + bx * k * k, y + tall * k, z + bz * k * k], stem = [0, .3, .62, 1].map((k) => ring(...at(k), .1 * tall ** .5 * (1 - .45 * k), 6));
    for (let i = 0; i < 3; i++) band(stem[i], stem[i + 1], MADE.trunk, id);
    const crown = at(1), long = .46 * tall ** .75;
    for (let f = 0; f < 11; f++) {
      const a = f / 11 * Math.PI * 2 + t, lift = .5 + .55 * random(f + t * 13), dx = Math.cos(a), dz = Math.sin(a);
      const spine = [0, .36, .72, 1].map((k) => [crown[0] + dx * long * 1.45 * k, crown[1] + long * (lift * 1.5 * k - (1.2 + lift) * k * k), crown[2] + dz * long * 1.45 * k]), half = [.05, .2, .17, .01].map((v) => v * long * 1.25);
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const edge = (i) => [spine[i][0] - dz * side * half[i], spine[i][1] - half[i] * .75, spine[i][2] + dx * side * half[i]]; face([spine[k], spine[k + 1], edge(k + 1), edge(k)], MADE.leaf, id, [crown[0], crown[1] - 9, crown[2]]); }
    }
  });
  const lamps = LAMPS.map((near, i) => {
    const [x, z] = world(pathAt(near) + (i % 2 ? .82 : -.82), near), y = groundAt(x, z), id = 14;
    block(x, z, .785, .035, .035, y - .2, y + 1.02, MADE.trunk, id, .7); block(x, z, .785, .1, .1, y + 1.02, y + 1.2, MADE.lamp, id, .72); block(x, z, .785, .13, .13, y + 1.2, y + 1.25, MADE.trunk, id, .5);
    windows.push(x, y + 1.11, z, 2, .16, .16, 15, 0, .4);
    return [x, z];
  });
  STAIRS.forEach(({ near, deep, long }, k) => {
    const steps = k + 5, [x, z] = world(pathAt(near), near), angle = Math.atan2(z, x), high = groundAt(x * .985, z * .985);
    for (let i = 0; i < steps; i++) { const out = .15 + i * long / steps; block(x + Math.cos(angle) * out, z + Math.sin(angle) * out, angle, long / steps * .5 + .02, .62 + k * .09, high - deep - 1.6, high - deep * (i + .5) / steps, MADE.stone, FIXED); }
    for (const side of [-1, 1]) block(x + Math.cos(angle) * long * .45 - Math.sin(angle) * side * (.72 + k * .09), z + Math.sin(angle) * long * .45 + Math.cos(angle) * side * (.72 + k * .09), angle, long * .55, .07, high - deep - 1.6, high + .06, MADE.edge, FIXED);
  });
  const SPOKES = 120, spoke = (s) => s / SPOKES * Math.PI * 2 - Math.PI;
  RIMS.forEach(([, deep], k) => { // the walls of the terraces, with a light edge
    const drop = RIMS.slice(0, k).reduce((sum, [, d]) => sum + d, 0), on = (s, r, y) => { const a = spoke(s), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, round(x, z) - drop + y, z]; };
    for (let s = 0; s < SPOKES; s++) {
      const r = rim(k, spoke(s)), q = rim(k, spoke(s + 1));
      face([on(s, r, -deep - .3), on(s + 1, q, -deep - .3), on(s + 1, q, 0), on(s, r, 0)], MADE.edge, FIXED, [0, -4, 0]);
      face([on(s, r, .035), on(s + 1, q, .035), on(s + 1, q - .16, .035), on(s, r - .16, .035)], MADE.stone, FIXED, [0, -99, 0]);
      face([on(s, r, 0), on(s + 1, q, 0), on(s + 1, q, .035), on(s, r, .035)], MADE.stone, FIXED, [0, -4, 0]);
    }
  });
  const casters = solid.length / 8;
  const reach = [...RIMS.map((_, k) => (a) => rim(k, a)), () => HILL * .94], parts = [10, 5, 6, 6, 9];
  reach.forEach((outer, k) => {
    const inner = k ? reach[k - 1] : () => 0, drop = RIMS.slice(0, k).reduce((sum, [, d]) => sum + d, 0);
    const at = (s, j) => { const a = spoke(s), r = mix(inner(a), outer(a), j / parts[k]), x = Math.cos(a) * r, z = Math.sin(a) * r, y = round(x, z); return [x, y - drop, z, x / HILL, (y + HILL) / HILL, z / HILL, MADE.hill, FIXED]; };
    for (let j = 0; j < parts[k]; j++) for (let s = 0; s < SPOKES; s++) { const a = at(s, j), b = at(s, j + 1), c = at(s + 1, j + 1), d = at(s + 1, j); solid.push(...a, ...c, ...b, ...a, ...d, ...c); }
  });
  for (const door of doors) { // a trodden way from the path to every door. It starts on the path, which ends where the last one leaves
    const { points, along, last } = line(null, door), begin = points.findIndex(([x, z]) => seenFrom(x, z)[1] < door.leave + 1.3), wide = (i) => mix(.36, door.id ? .19 : .27, smooth(.8, Math.min(3, last - along[begin]), along[i] - along[begin]));
    const edge = (i, side) => { const [ax, az] = points[i - 1], [bx, bz] = points[i + 1], far = Math.hypot(bx - ax, bz - az) / wide(i) / side, x = points[i][0] - (bz - az) / far, z = points[i][1] + (bx - ax) / far; return [x, footing(x, z) + .014, z]; };
    for (let i = begin; along[i + 1] < last; i++) face([edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i + 1, -1)], MADE.path, FIXED, [0, -99, 0]);
  }
  return { solid: new Float32Array(solid), casters, windows: new Float32Array(windows), lamps };
}

// ---------- Life on the hill: people who go in and out through the front doors, and a child with a kite ----------
const FLYER = [6.6, 4.3];
function life(now, kite, { folk, day }, buildings) {
  const list = [], { face, block, ring, band } = builder(list), P = MADE.paint, [SHIRT, WHITE, BLUE, PLUM, SKIN, GOLD, RED] = [5, 6, 7, 8, 9, 10, 11].map((i) => P + i);
  const person = (x, y, z, angle, size, step, shirt, skirt, lifted) => {
    const c = Math.cos(angle), s = Math.sin(angle), at = (ahead, aside) => [x + (c * ahead - s * aside) * size, z + (s * ahead + c * aside) * size], up = (v) => y + v * size;
    for (const side of [-1, 1]) { const swing = Math.sin(step) * side * .11, [lx, lz] = at(swing, side * .05); const [hx, hz] = at(0, side * .05); block(lx, lz, angle, .026 * size, .026 * size, up(0), up(.2), SKIN, FIXED, 1.1, [hx - lx, hz - lz]); }
    block(x, z, angle, .07 * size, .1 * size, up(.16), up(.32), skirt, FIXED, .72); block(x, z, angle, .055 * size, .078 * size, up(.3), up(.5), shirt, FIXED, .9);
    if (shirt === WHITE) { const [px, pz] = at(-.085, 0); block(px, pz, angle, .038 * size, .06 * size, up(.33), up(.49), RED, FIXED, .86); }
    const [hx, hz] = at(.012, 0), head = [[.49, .036], [.545, .068], [.61, .06], [.65, .02]].map(([h, r]) => ring(hx, up(h), hz, r * size, 6)); for (let i = 0; i < 3; i++) band(head[i], head[i + 1], i > 1 ? SHIRT : SKIN);
    if (lifted) { const [ax, az] = at(.03, .1), [bx, bz] = at(.13, .1); block(ax, az, angle, .02 * size, .02 * size, up(.44), up(.7), SKIN, FIXED, .9, [bx - ax, bz - az]); return [bx, up(.72), bz]; }
  };
  const open = new Float32Array(16); // how far each door is open
  folk.forEach((one, i) => {
    const { home, goal, grown, size, start } = one, spot = whereabouts(one, (now / 1000 + start) % day); if (!spot) return;
    for (const [door, far] of [[goal, spot.toGoal], [home, spot.toHome]]) if (door !== null) open[door] = Math.max(open[door], smooth(1.5, .8, Math.abs(far)));
    const { x, z, at, ahead, near, angle, ground } = spot, step = at / size * 14.3 * ahead + i, floor = near < 1 ? doorOf(buildings[spot.toGoal === near ? goal : home]).low : 0; // the feet keep pace with the ground
    if (!spot.inside) person(x, mix(ground, floor, smooth(.42, .26, near)) + Math.abs(Math.sin(step)) * .018, z, angle, size, step, grown ? SHIRT : WHITE, i % 3 === 2 ? PLUM : BLUE, false);
  });
  buildings.forEach((b, id) => { // the door turns on the side away from the visitor, so that nobody is hidden behind it
    const { x, z, low, high } = doorOf(b), turn = open[id] * 1.8, [dx, dz] = [Math.sin(turn), Math.cos(turn)], on = (k, out) => [x + .035 + dx * k + dz * out, z - HALF_DOOR + dz * k - dx * out], angle = Math.atan2(dz, dx);
    block(...on(HALF_DOOR, 0), angle, HALF_DOOR, .016, low, high, P + id % DOORS.length, id); block(...on(HALF_DOOR * 1.72, .03), angle, .02, .02, low + .28, low + .325, GOLD, id);
  });
  const [fx, fz] = world(...FLYER), hand = person(fx, groundAt(fx, fz), fz, .785 + Math.PI, .95, 0, WHITE, BLUE, true);
  const casters = list.length / 8; // the kite itself throws no shadow
  if (kite) { // it turns with the wind, and the tail follows
    const { at: [kx, ky, kz], tilt, size } = kite, [rx, rz] = world(1, 0), c = Math.cos(tilt), s = Math.sin(tilt), on = (a, b) => [kx + rx * (a * c - b * s) * size, ky + (a * s + b * c) * size, kz + rz * (a * c - b * s) * size], front = [kx - 99, ky, kz - 99];
    const [top, right, foot, left, middle] = [[0, .62], [.44, .12], [0, -.72], [-.44, .12], [0, .12]].map(([a, b]) => on(a, b));
    face([top, right, middle], RED, FIXED, front); face([middle, right, foot], GOLD, FIXED, front); face([top, middle, left], GOLD, FIXED, front); face([left, middle, foot], RED, FIXED, front);
    let last = foot; for (let i = 1; i < 12; i++) { const wave = Math.sin(now * .0036 - i * .62) * .035 * i, next = on(-.03 * i + wave, -.72 - i * .17), w = .03 * size; face([[last[0], last[1] + w, last[2]], [next[0], next[1] + w, next[2]], [next[0], next[1] - w, next[2]], [last[0], last[1] - w, last[2]]], i % 3 ? RED : GOLD, FIXED, front); last = next; }
    last = hand; for (let i = 1; i <= 14; i++) { const t = i / 14, sag = Math.sin(t * Math.PI) * -.55, next = [mix(hand[0], middle[0], t), mix(hand[1], middle[1], t) + sag, mix(hand[2], middle[2], t)], w = .011; face([[last[0] - rx * w, last[1], last[2] - rz * w], [last[0] + rx * w, last[1], last[2] + rz * w], [next[0] + rx * w, next[1], next[2] + rz * w], [next[0] - rx * w, next[1], next[2] - rz * w]], MADE.trunk, FIXED, front); last = next; }
  }
  return { list: new Float32Array(list), casters, open };
}

// ---------- Drawing ----------
const RISING = `uniform float uRise[16]; uniform float uTall[16]; vec3 raised(vec3 p, float id) { int i = int(id + .5); return i > 14 ? p : p - vec3(0., (1. - uRise[i]) * uTall[i], 0.); }`;
const SOLID_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float made; layout(location=3) in float id;
uniform mat4 uView, uLight; uniform float uBase[16]; out vec3 vN; out vec4 vLight; out float vMade, vUp; out vec2 vAt; ${RISING}
void main() { vec3 q = raised(p, id); vN = n; vMade = made; vLight = uLight * vec4(q + n * .035, 1.); int i = int(id + .5); vUp = i > 7 ? 9. : q.y - uBase[i]; vAt = q.xz; gl_Position = uView * vec4(q, 1.); }`;
const SOLID_F = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec4 vLight; in float vMade, vUp; in vec2 vAt; out vec4 color;
uniform vec3 uSun, uLit, uShade, uRoof, uGround, uShadow, uLeaf, uLeafShade, uLow, uZinc, uZincShade, uPaint[${PAINTS.length}]; uniform vec2 uLamp[${LAMPS.length}]; uniform float uNight, uPath; uniform sampler2DShadow uMap;
const vec3 LAMP = vec3(1., .78, .42);
float sunlight() { vec3 q = vLight.xyz * .5 + .5; vec2 edge = abs(vLight.xy); float s = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(uMap, vec3(q.xy + vec2(x, y) / 1150., q.z - .0016)); return mix(s / 9., 1., smoothstep(.86, .98, max(edge.x, edge.y))); }
void main() {
  float facing = dot(normalize(vN), uSun), open = sunlight(), sun = smoothstep(-.05, .55, facing) * open, pool = 0.; vec3 c; int made = int(vMade + .5);
  for (int i = 0; i < ${LAMPS.length}; i++) { vec2 d = vAt - uLamp[i]; pool += exp(-dot(d, d) * .85); }
  if (made == ${MADE.wall}) c = mix(uShade, uLit, sun) * mix(.8, 1.03, smoothstep(0., 7., vUp)) * mix(.86, 1., smoothstep(0., .9, vUp));
  else if (made == ${MADE.roof}) c = mix(mix(uShade, uRoof, .5), uRoof, sun);
  else if (made == ${MADE.leaf}) c = mix(uLeafShade, uLeaf, smoothstep(-.4, .8, facing) * (.35 + .65 * open));
  else if (made == ${MADE.trunk}) c = mix(uShade, uLeafShade, .45) * .8;
  else if (made == ${MADE.zinc}) c = mix(uZincShade, uZinc, .25 + .75 * sun);
  else if (made == ${MADE.edge}) c = mix(uShadow * .86, mix(uShadow, uGround, .45), sun);
  else if (made == ${MADE.stone}) c = mix(mix(uShadow, uRoof, .42), mix(uGround, uRoof, .86), .2 + .8 * sun);
  else if (made == ${MADE.lamp}) c = mix(uRoof, vec3(1., .93, .7), uNight);
  else if (made == ${MADE.path}) { float light = .22 + .78 * open; c = mix(mix(uShadow, uRoof, .5), mix(uGround, uRoof, .8), light) + LAMP * pool * uNight * .36; }
  else if (made == ${MADE.inside}) c = mix(uShade * mix(.3, .8, sun), vec3(1., .74, .38) * mix(1., .72, smoothstep(0., .7, vUp)), uNight) * (.85 + .15 * vN.y);
  else if (made >= ${MADE.paint}) c = uPaint[made - ${MADE.paint}] * mix(vec3(1.), vec3(.5, .44, .62), uNight) * mix(.62, 1.04, sun);
  else { // the ground, with rows of crops on the terraces and a path to the tallest tower
    float far = length(vAt), right = (vAt.x - vAt.y) * .7071, near = (vAt.x + vAt.y) * .7071, angle = atan(vAt.y, vAt.x), light = .22 + .78 * open;
    c = mix(uShadow, uGround, light) * mix(1.03, .97, smoothstep(0., 10., far));
    float field = smoothstep(8.4, 9., far) * smoothstep(-.12, .12, sin(angle * 5. + floor(far / 6.4) * 1.9)), rows = smoothstep(.3, .42, abs(fract(far * 1.35 + angle * .35) - .5)), sharp = 1. - smoothstep(.25, .9, fwidth(far * 1.35));
    c = mix(c, mix(uLeafShade, uLeaf, light), field * mix(.35, rows, sharp) * .62);
    float side = abs(right - 2.6 * sin((near - 1.2) * .26) * smoothstep(1.2, 9., near)) - (.4 + near * .012) * smoothstep(uPath - .2, uPath + 1.2, near), edge = max(fwidth(side), .001), walk = smoothstep(edge, -edge, side) * smoothstep(uPath - .1, uPath + .1, near);
    c = mix(c, mix(mix(uShadow, uRoof, .5), mix(uGround, uRoof, .8), light), walk);
    c = mix(c, uLow, smoothstep(15., 44., far) * .55);
    c += LAMP * pool * uNight * (.2 + .16 * walk);
  }
  if (made != ${MADE.hill} && made != ${MADE.lamp} && made < ${MADE.path}) c += c * LAMP * pool * uNight * 1.1 * smoothstep(3., .2, vUp > 8.9 ? .2 : vUp);
  color = vec4(c, 1.);
}`;
const WINDOW_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in float side; layout(location=2) in vec2 size; layout(location=3) in float id; layout(location=4) in float late; layout(location=5) in float mood;
uniform mat4 uView; uniform vec3 uRight, uUp; uniform float uOn[16], uSeen[16], uHalo; out vec2 vAt; out float vOn, vMood, vHigh; ${RISING}
void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; int i = int(id + .5); vAt = k; vMood = mood; vHigh = p.y; vOn = smoothstep(late, late + .04, uOn[i] * 1.05) * uSeen[i];
  bool lamp = side > 1.5; vec2 s = size * mix(1., lamp ? 7. : 3.2, uHalo); vec3 q = raised(p, id) + (lamp ? (uRight * k.x + uUp * k.y) * s.x : side < .5 ? vec3(uHalo * .02, k.y * s.y, -k.x * s.x) : vec3(k.x * s.x, k.y * s.y, uHalo * .02)); gl_Position = uView * vec4(q, 1.); if (uHalo > .5 ? vOn < .01 : lamp) gl_Position = vec4(2., 2., 2., 1.); }`;
const WINDOW_F = `#version 300 es
precision highp float; in vec2 vAt; in float vOn, vMood, vHigh; uniform vec3 uGlass, uMiddle; uniform float uHalo, uNight; out vec4 color;
void main() { vec3 lamp = mix(vec3(1., .80, .42), vec3(1., .95, .74), vMood);
  if (uHalo > .5) { float d = max(0., 1. - length(vAt)); color = vec4(lamp * d * d * .17 * vOn * uNight, 0.); }
  else { vec3 glass = mix(uGlass, uMiddle, (.12 + .3 * smoothstep(1., 10., vHigh)) * (.7 + .3 * vAt.y) * (1. - uNight)); color = vec4(mix(glass, mix(glass, lamp, .55 + .45 * uNight), vOn), 1.); } }`;
const SKY_V = `#version 300 es
out vec2 at; void main() { at = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(at, .9999, 1.); }`;
// The sky is painted flat. "q" is the distance from the top of the hill, in steps.
const SKY_F = `#version 300 es
precision highp float; in vec2 at; out vec4 color; uniform vec3 uTop, uMiddle, uLow, uDisc, uGlow, uHills, uFar, uCloud; uniform vec2 uSunAt, uMoonAt, uAim, uSteps; uniform float uShine, uNight, uTurn, uNow, uHigh;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ridge(float x, float s) { return sin(x + s) * .55 + sin(x * 2.3 + s * 1.7) * .3 + sin(x * 5.1 + s * 3.1) * .1; }
float puff(vec2 p) { float d = length(p - vec2(-1.2, .3)) - .52; d = min(d, length(p - vec2(-.35, .6)) - .82); d = min(d, length(p - vec2(.65, .42)) - .64); d = min(d, length(p - vec2(1.42, .2)) - .4); return max(d, -p.y); }
void main() {
  vec2 q = (at - uAim) * uSteps; float pixel = fwidth(q.y), up = q.y / uHigh; vec3 c = mix(uMiddle, uTop, smoothstep(.1, 1., up));
  float far = length(q - uSunAt), glow = exp(-far * far / 60.) * uShine; c = mix(c, uLow, clamp(smoothstep(.55, -.2, up) * mix(1., .3 + glow, uNight), 0., 1.)); c = mix(c, uGlow, clamp(glow * .6, 0., 1.));
  vec2 cell = floor(gl_FragCoord.xy / 2.); float star = step(.9991, hash(cell)); c += star * smoothstep(.6, 1., uNight) * smoothstep(.12, .6, up) * (.15 + .75 * hash(cell + 91.)) * (.75 + .25 * sin(uNow * 1.4 + hash(cell + 7.) * 40.));
  c = mix(c, uDisc, smoothstep(pixel, -pixel, far - 1.3));
  float moon = length(q - uMoonAt), bite = length(q - uMoonAt - vec2(-.5, .34)); c += vec3(.36, .33, .5) * exp(-moon * moon / 9.) * uNight; c = mix(c, mix(vec3(1., .95, .82), c, .9 * smoothstep(-pixel, pixel, .98 - bite)), smoothstep(pixel, -pixel, moon - 1.08) * uNight);
  for (int i = 0; i < 5; i++) { float n = float(i), size = 1.05 + .55 * hash(vec2(n, 3.)); vec2 p = q - vec2(mod(n * 9.3 + 4. + uNow * (.1 + .035 * n) - uTurn * 5., 46.) - 26., 5.6 + 1.75 * mod(n * 2., 5.)); float d = puff(p / size) * size; c = mix(c, mix(mix(c, uCloud, .45), uCloud, smoothstep(0., 1.3, p.y / size)), smoothstep(pixel, -pixel, d) * mix(.86, .5, uNight)); }
  for (int i = 0; i < 3; i++) { float n = float(i), top = 2.3 - n * .72 + (1.15 - n * .22) * ridge(q.x * (.17 + n * .04) - uTurn * (1. + n * .8), n * 2.4 + .9); vec3 hill = mix(uFar, uHills, n * .5); hill = mix(hill, uLow, .55 * smoothstep(1.4, -1.6, q.y - top + 1.6) * (1. - .7 * uNight)); hill = mix(hill, uGlow, glow * .45);
    vec2 home = floor(q * 4.), lamp = vec2(hash(home + n * 31.), hash(home + n * 57.)); float near = sin(q.x * .9 + n * 2.) * sin(q.x * .37 + n) + .4 * sin(q.y * 1.7 + n); hill += vec3(1., .74, .38) * step(.9 - .16 * near, hash(home * 1.7 + n * 13.)) * smoothstep(.16, .04, length(fract(q * 4.) - .2 - .6 * lamp)) * uNight * uNight * smoothstep(.2, .5, top - q.y) * smoothstep(3.6, 1.6, top - q.y); c = mix(c, hill, smoothstep(pixel, -pixel, q.y - top)); }
  color = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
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

async function mount(host, options = {}) {
  const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true");
  // Without a graphics chip every picture would stop the whole page for a moment. The still picture is better there.
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // The device prepares the four programs in the background. Meanwhile the city is planned, with pauses in which the page can go on.
  const programs = [[SOLID_V, SOLID_F], [WINDOW_V, WINDOW_F], [SKY_V, SKY_F], [SOLID_V, "#version 300 es\nprecision mediump float; void main() {}"]].map((sources) => {
    const p = gl.createProgram(); sources.forEach((source, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); });
    gl.linkProgram(p); return p;
  });
  const pause = (ms) => new Promise((next) => { setTimeout(next, ms); });
  const city = plan((options.numbers && options.numbers.length ? options.numbers : [700, 300, 200, 50, 7, 5]).map((n) => Number(n) || 0)), { buildings } = city;
  const streets = ways(buildings); await pause(); const town = people(streets); await pause(); const made = shapes(buildings, options.bare, streets), highest = Math.max(4, ...buildings.map((b) => b.height)) + .7;
  const background = gl.getExtension("KHR_parallel_shader_compile"), busy = () => !gl.isContextLost() && programs.some((p) => !gl.getProgramParameter(p, background.COMPLETION_STATUS_KHR));
  if (background) while (busy()) await pause(8);
  for (const p of programs) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("The 3D city could not start.", gl.getProgramInfoLog(p)); return null; }
  const [solid, glass, sky, shade] = programs.map((p) => {
    const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) { const name = gl.getActiveUniform(p, i).name.replace("[0]", ""); at[name] = gl.getUniformLocation(p, name); }
    return { p, at };
  });

  const layout = (data, stride, parts, instanced) => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0; parts.forEach((size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4); if (instanced) gl.vertexAttribDivisor(i, 1); offset += size; });
    return { vao, buffer };
  };
  const solidArray = layout(made.solid, 8, [3, 3, 1, 1]).vao, windowArray = layout(made.windows, 9, [3, 1, 2, 1, 1, 1], true).vao, living = layout(null, 8, [3, 3, 1, 1]), empty = gl.createVertexArray();
  const MAP = 1024, map = gl.createTexture(), mapFrame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, MAP, MAP, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, mapFrame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // Everything that can change, with the value it is moving to.
  const still = calm(), standing = still || options.standing, seen = new Float32Array(16).fill(1), rise = new Float32Array(16).fill(standing ? 1 : 0), on = new Float32Array(16).fill(1), tall = new Float32Array(16).fill(5), base = new Float32Array(16);
  buildings.forEach((b, i) => { tall[i] = b.height + b.width; base[i] = b.base; });
  let time = options.time || 0, lights = options.lights || 0, focus = null, focusAmount = 0, focusAt = [0, 0, 0], turn = 0, turnTo = 0, lean = 0, leanTo = 0, spin = 0, scroll = 0, started = 0, running = 0, visible = false, last = 0, view = null, dead = false, ground = "", air = [], disc = null, pointer = null;
  const moves = new Set(); // running changes: each is called with the time and says whether it is finished
  const change = (from, to, length, set) => { if (still || !length) { set(to); wake(); return; } const begin = performance.now(); const move = (now) => { const t = Math.min(1, Math.max(0, (now - begin) / length)); set(from + (to - from) * (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)); return t >= 1; }; move.kind = set.name; for (const other of moves) if (other.kind && other.kind === set.name) moves.delete(other); moves.add(move); wake(); };

  // The hill is never quite still: children walk, the kite flies, clouds pass. On a slow device the picture gets
  // a little coarser first. If that does not help, life pauses, and the city only moves when the visitor turns it.
  // It also rests when nobody has touched the page for a while, to save the battery.
  const ended = new AbortController(), listen = (target, kind, action) => target.addEventListener(kind, action, { passive: true, signal: ended.signal }); // all of them stop together
  let lived = FIRST - (still ? .5 : 4), drawn = 0, late = 0, sharper = 1, tired = still || options.life === false, touched = performance.now();
  const REST = 45000; for (const sign of ["pointermove", "pointerdown", "scroll", "keydown"]) listen(window, sign, () => { const resting = performance.now() - touched > REST; touched = performance.now(); if (resting) { drawn = 0; wake(); } });
  listen(document, "visibilitychange", () => { drawn = 0; }); // the time in another tab does not count
  function pace(gap) {
    late = gap > 400 ? late + 11 : gap > 110 ? late + 4 : gap > 52 ? late + 1 : Math.max(0, late - 1); if (late < 22) return;
    late = 0; if (sharper > .7) { sharper *= .7; measure(); } else tired = true;
  }
  let size = [1, 1, 1];
  const measure = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h))) * sharper; size = [w, h, sharp]; canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); wake(); };

  // The place of the camera. "x" and "y" say where on the screen the city stands, "unit" is the length of one step in pixels.
  const shot = { turn: 0, rise: .17, zoom: 1, aim: [0, 0, 0], ...options.shot }, [aimX, aimZ] = world(shot.aim[0], shot.aim[1]);
  // On the way from page to page the city stays: it starts where the visitor last saw it.
  let start = null, settled = 1;
  const setTime = function time_(v) { time = v; if (options.onTime) options.onTime(v % DAWN); }, setLights = function lights_(v) { lights = v; if (options.onLights) options.onLights(v); };
  // The day only goes forward: after the night comes the morning.
  const goTo = (from, to, length) => change(from, to + (from > .7 && to < .7 ? DAWN : 0), length, setTime);
  function comeFrom(note) {
    const box = host.getBoundingClientRect();
    if (note.unit) { start = { ...note, x: note.x - box.left, y: note.y - box.top }; turn = turnTo = 0; settled = 0; change(0, 1, 1700, function settle_(v) { settled = v; }); }
    time = note.time; lights = note.lights; lived = note.lived || lived; goTo(note.time, options.time || 0, 1700); change(note.lights, options.lights || 0, 1700, setLights);
  }
  function frame(w, h) {
    const own = ownFrame(w, h); if (settled >= 1) return own;
    const from = { x: start.x / w * 2 - 1, y: 1 - start.y / h * 2, unit: start.unit, turn: start.turn, rise: start.rise, aim: start.aim }, now = {};
    for (const key in own) now[key] = mix(from[key] ?? own[key], own[key], settled);
    return now;
  }
  // The visitor's text keeps its room: on a wide screen the city stands beside it, on a narrow one below it.
  function ownFrame(w, h) {
    const beside = options.beside !== undefined ? options.beside : w > 860, top = options.top ? options.top() : beside ? 84 : 24, y = options.y ?? (beside ? -.34 : -.36), stand = (1 - y) / 2 * h;
    const unit = Math.max(10, Math.min((stand - top) / highest, beside ? w * .043 : w * .08)) * (beside ? shot.zoom : Math.min(1, shot.zoom)); // below a title there is no room to come closer
    const clear = options.clear ? options.clear() : 0; // where the text ends: the towers stand to the right of it
    return { x: beside ? Math.min(1 - 12.4 * unit / w, Math.max(options.x || .4, (clear + 30 + 3.2 * unit) * 2 / w - 1)) : -.85 * unit / (w / 2), y, unit, turn: shot.turn, rise: shot.rise, aim: beside ? [aimX, shot.aim[2], aimZ] : [0, 0, 0] };
  }
  const near = 6, far = 90, distance = 34;
  function draw() {
    const [w, h] = size, hour = hourAt(time), now = frame(w, h), { night } = hour;
    // The camera stands in front of the city's nearest corner, so two sides of every tower are visible, as in the logo.
    const facing = now.turn + turn, angle = Math.PI / 4 + facing, rising = Math.max(.05, now.rise + lean + scroll * .14), unit = now.unit * (1 + focusAmount * (w > 860 ? .3 : .16));
    const aim = mix(now.aim, focusAt, focusAmount), eye = [aim[0] + Math.sin(angle) * Math.cos(rising) * distance, aim[1] + Math.sin(rising) * distance, aim[2] + Math.cos(angle) * Math.cos(rising) * distance];
    const fx = unit * distance / (w / 2), fy = unit * distance / (h / 2), px = now.x, py = now.y;
    const lens = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, -px, -py, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]), looking = lookFrom(eye, aim);
    view = multiply(lens, looking);
    const sunHeight = hour.height + scroll * .3, sun = [Math.cos(sunHeight) * .9, Math.sin(sunHeight), -Math.cos(sunHeight) * .43], span = 13;
    const sunView = multiply(new Float32Array([1 / span, 0, 0, 0, 0, 1 / span, 0, 0, 0, 0, -1 / 32, 0, 0, 0, -1, 1]), lookFrom([sun[0] * 30, sun[1] * 30 + 1.2, sun[2] * 30], [0, 1.2, 0]));

    const clock = time % DAWN, playing = 1 - smooth(.58, .78, clock) + smooth(1.12, 1.28, clock), sway = lived, wind = [4.7 + Math.sin(sway * .5) * .8 + Math.sin(sway * .23) * .5, 8 + Math.sin(sway * .8) * .35 + Math.cos(sway * .37) * .3];
    if (pointer) { wind[0] = mix(wind[0], Math.min(8.5, Math.max(2.8, pointer[0])), .45); wind[1] = mix(wind[1], Math.min(9.6, Math.max(4, pointer[1])), .45); }
    kiteAt = kiteAt ? mix(kiteAt, wind, .06) : wind; const hold = [FLYER[0] - .1, 1], [kx, kz] = world(mix(hold[0], kiteAt[0], playing), mix(FLYER[1] + .1, 2, playing));
    const beings = life(lived * 1000, options.kite === false || playing < .04 ? null : { at: [kx, mix(hold[1] - .6, kiteAt[1], playing), kz], tilt: -.35 + Math.sin(sway * .9) * .16 + (wind[0] - kiteAt[0]) * -.12, size: .3 + .55 * playing }, town, buildings);
    gl.bindBuffer(gl.ARRAY_BUFFER, living.buffer); gl.bufferData(gl.ARRAY_BUFFER, beings.list, gl.DYNAMIC_DRAW);

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const place = (s) => { gl.useProgram(s.p); gl.uniform1fv(s.at.uRise, rise); gl.uniform1fv(s.at.uTall, tall); if (s.at.uBase) gl.uniform1fv(s.at.uBase, base); };
    const things = (count, moving) => { gl.bindVertexArray(solidArray); gl.drawArrays(gl.TRIANGLES, 0, count); gl.bindVertexArray(living.vao); gl.drawArrays(gl.TRIANGLES, 0, moving); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, mapFrame); gl.viewport(0, 0, MAP, MAP); gl.clear(gl.DEPTH_BUFFER_BIT);
    place(shade); gl.uniformMatrix4fv(shade.at.uView, false, sunView); things(made.casters, beings.casters);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    place(solid); gl.uniformMatrix4fv(solid.at.uView, false, view); gl.uniformMatrix4fv(solid.at.uLight, false, sunView); gl.uniform3fv(solid.at.uSun, sun); gl.uniform1f(solid.at.uNight, night); gl.uniform1i(solid.at.uMap, 0); gl.uniform1f(solid.at.uPath, streets.ends);
    gl.uniform3fv(solid.at.uPaint, PALETTE); gl.uniform2fv(solid.at.uLamp, made.lamps.flat());
    for (const [name, value] of [["uLit", hour.lit], ["uShade", hour.shade], ["uRoof", hour.roof], ["uGround", hour.ground], ["uShadow", hour.shadow], ["uLeaf", hour.leaf], ["uLeafShade", hour.leafShade], ["uLow", hour.low], ["uZinc", hour.zinc], ["uZincShade", hour.zincShade]]) gl.uniform3fv(solid.at[name], value);
    things(made.solid.length / 8, beings.list.length / 8);

    place(glass); gl.uniformMatrix4fv(glass.at.uView, false, view); gl.uniform1fv(glass.at.uOn, on); gl.uniform1fv(glass.at.uSeen, seen); gl.uniform3fv(glass.at.uGlass, hour.glass); gl.uniform3fv(glass.at.uMiddle, hour.middle); gl.uniform1f(glass.at.uNight, night); gl.uniform1f(glass.at.uHalo, 0);
    gl.uniform3f(glass.at.uRight, looking[0], looking[4], looking[8]); gl.uniform3f(glass.at.uUp, looking[1], looking[5], looking[9]);
    gl.bindVertexArray(windowArray); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, made.windows.length / 9);

    // How high the edge of the round hill stands above the point the camera looks at.
    const flat = Math.hypot(eye[0], eye[2]), deep = eye[1] + HILL, crest = Math.min(.95, py + Math.tan(rising - (Math.atan2(deep, flat) - Math.asin(Math.min(1, HILL / Math.hypot(deep, flat))))) * fy);
    // The sun and the moon stay below the menu, or below the title on a narrow screen, so that no word stands on their light. They also stay inside the picture and out from behind the highest tower, until the visitor turns the city.
    const wide = w > 860, roof = wide ? 112 : Math.max(40, options.top ? options.top() - 6 : 0), room = ((1 - crest) / 2 * h - roof) / unit, edge = (1 - px) / 2 * w / unit;
    const inPicture = (right, up, radius) => [Math.max(wide ? 3.4 : 4.2, Math.min(edge - radius - .4, right - 5.4 * now.turn)) - 5.4 * turn, Math.min(up, room - radius)], sunAt = inPicture(hour.right, hour.up, 1.35), moonAt = inPicture(5, hour.moon, 1.15);
    sunAt[1] += scroll * 4; moonAt[1] += scroll * 2; disc = night > .5 ? moonAt : sunAt;
    gl.useProgram(sky.p); for (const [name, value] of [["uTop", hour.top], ["uMiddle", hour.middle], ["uLow", hour.low], ["uDisc", hour.sun], ["uGlow", hour.glow], ["uHills", hour.hills], ["uFar", hour.far], ["uCloud", hour.cloud]]) gl.uniform3fv(sky.at[name], value);
    gl.uniform2fv(sky.at.uSunAt, sunAt); gl.uniform2fv(sky.at.uMoonAt, moonAt); gl.uniform2f(sky.at.uAim, px, crest); gl.uniform2f(sky.at.uSteps, w / 2 / unit, h / 2 / unit); gl.uniform1f(sky.at.uHigh, (1 - crest) * h / 2 / unit);
    gl.uniform1f(sky.at.uShine, hour.shine); gl.uniform1f(sky.at.uNight, night); gl.uniform1f(sky.at.uTurn, facing); gl.uniform1f(sky.at.uNow, lived);
    disc = [(px + 1) / 2 * w + disc[0] * unit, (1 - crest) / 2 * h - disc[1] * unit, 1.5 * unit];
    gl.bindVertexArray(empty); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);

    if (night > 0) { // the soft light around the lamps and every lit window
      gl.useProgram(glass.p); gl.uniform1f(glass.at.uHalo, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindVertexArray(windowArray); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, made.windows.length / 9); gl.depthMask(true);
    }
    ground = css(hour.ground); air = [hour.top, hour.middle, hour.low]; if (options.onPaint) options.onPaint(css(hour.top), ground);
  }
  let kiteAt = null;

  const spring = (value, to, dt, speed) => value + (to - value) * (1 - Math.exp(-dt * speed));
  function tick(now) {
    running = 0; if (dead || !visible) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let busy = !started;
    if (!started) started = now;
    if (!standing) for (let i = 0; i < FIXED; i++) { const begin = i < 8 ? 120 + i * 130 : i < 14 ? 900 + (i - 8) * 90 : 1500, t = Math.min(1, Math.max(0, (now - started - begin) / (i < 8 ? 1500 : 800))); if (t < 1 || rise[i] < 1) busy = true; rise[i] = ease(t); }
    for (const move of moves) { if (move(now)) moves.delete(move); busy = true; }
    turnTo = Math.max(-.8, Math.min(.8, turnTo + spin * dt)); spin *= Math.exp(-dt * 3);
    const before = [turn, lean, focusAmount]; turn = spring(turn, turnTo, dt, 6); lean = spring(lean, leanTo, dt, 5); focusAmount = spring(focusAmount, focus === null ? 0 : 1, dt, 4);
    buildings.forEach((b, i) => { on[i] = lights; const to = focus === null || focus === b.index ? 1 : .16; seen[i] = still ? to : spring(seen[i], to, dt, 6); if (Math.abs(seen[i] - to) > .004) busy = true; });
    if (still) { turn = turnTo; lean = leanTo; focusAmount = focus === null ? 0 : 1; }
    if (Math.abs(before[0] - turn) + Math.abs(before[1] - lean) + Math.abs(before[2] - focusAmount) > .0004 || Math.abs(spin) > .01) busy = true;
    if (asked) { busy = true; asked = false; }
    if (busy || now - drawn > 31) { // when only the kite and the children move, 30 pictures a second are enough
      if (drawn && !tired) { pace(now - drawn); lived += Math.min(.1, (now - drawn) / 1000); }
      drawn = now; draw(); if (!canvas.isConnected) { host.append(canvas); if (options.onDraw) options.onDraw(); requestAnimationFrame(() => host.classList.add("city-on")); }
    }
    if (busy || (!tired && now - touched < REST)) running = requestAnimationFrame(tick);
  }
  let asked = false;
  const wake = () => { asked = true; if (!running && visible && !dead) running = requestAnimationFrame(tick); };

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
  const inSky = (x, y) => disc && options.onSky && Math.hypot(x - disc[0], y - disc[1]) < Math.max(26, disc[2]); // the sun or the moon
  let drag = null;
  if (options.interactive !== false) {
    listen(host, "pointerdown", (e) => { if (e.target.closest("a,button,input,textarea")) return; drag = { x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false }; });
    listen(host, "pointermove", (e) => {
      const box = host.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      if (drag) { const dx = e.clientX - drag.last; if (Math.abs(e.clientX - drag.x) > 6) { drag.moved = true; host.classList.add("city-turned"); if (!host.hasPointerCapture(e.pointerId)) host.setPointerCapture(e.pointerId); } turnTo = Math.max(-.8, Math.min(.8, turnTo - dx * .005)); spin = -dx * .005 / Math.max(.008, (e.timeStamp - drag.at) / 1000) * .5; drag.last = e.clientX; drag.at = e.timeStamp; }
      else if (tired) { if (e.pointerType === "mouse") host.style.cursor = inSky(x, y) ? "pointer" : ""; return; }
      else if (e.pointerType === "mouse") {
        const own = frame(box.width, box.height); pointer = [(x - (1 + own.x) / 2 * box.width) / own.unit, ((1 - own.y) / 2 * box.height - y) / own.unit]; if (pointer[0] < 1.5 || pointer[1] < 1.5) pointer = null;
        turnTo = (x / box.width - .5) * -.3; leanTo = (y / box.height - .5) * .08; host.style.cursor = inSky(x, y) ? "pointer" : "";
      }
      wake();
    });
    const end = (e) => { if (drag && !drag.moved && e.type === "pointerup") { const box = host.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; if (inSky(x, y)) options.onSky(); else if (options.onPick) options.onPick(buildingAt(x, y)); } drag = null; };
    listen(host, "pointerup", end); listen(host, "pointercancel", end); listen(host, "pointerleave", () => { pointer = null; });
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; ended.abort(); sized.disconnect(); watched.disconnect(); canvas.remove(); host.classList.remove("city-on"); if (options.onLost) options.onLost(); });
  const sized = new ResizeObserver(measure), watched = new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; last = performance.now(); drawn = 0; wake(); }, { root: document, rootMargin: "80px" }); sized.observe(host); watched.observe(host);
  if (options.followScroll) listen(window, "scroll", () => { if (tired) return; const box = host.getBoundingClientRect(); if (box.bottom > 0) { scroll = Math.min(1, Math.max(0, -box.top / box.height)); wake(); } });
  measure(); if (options.from) comeFrom(options.from);
  return {
    canvas, perLight: city.perLight, lit: buildings.map(({ index, lights: windows }) => ({ index, windows })),
    time(to, length) { options.time = to; goTo(time % DAWN, to, length); },
    lights(to, length) { options.lights = to; change(lights, to, length, setLights); },
    focus(index) { const b = buildings.find((item) => item.index === index); if (b) focusAt = [b.x, 0, b.z]; focus = b ? index : null; wake(); },
    get focused() { return focus; },
    comeFrom,
    state() {
      const box = host.getBoundingClientRect(), now = frame(box.width, box.height), [top, middle, low] = air.map(css), note = { time: time % DAWN, lights, lived, ground, sky: `linear-gradient(${top},${middle} 45%,${low} 78%)` };
      return box.bottom < 60 ? note : { ...note, x: box.left + (1 + now.x) / 2 * box.width, y: box.top + (1 - now.y) / 2 * box.height, unit: now.unit, turn: now.turn + turn, rise: now.rise + lean, aim: now.aim };
    },
  };
}
const PALETTE = PAINTS.flatMap(rgb);
window.HopeCity = { mount };
})();
