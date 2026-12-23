// Day and night, depth and movement for the public pages. site.js fills in the content and then announces "hopealive:ready".
// Without this file, without 3D, or with "reduce motion" switched on, every text, photo and link is still there.
(() => {
"use strict";
const one = (query, inside = document) => inside.querySelector(query), all = (query, inside = document) => [...inside.querySelectorAll(query)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, hasMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const root = document.documentElement, within = (v, low, high) => Math.max(low, Math.min(high, v));
// Calls "then" once, as soon as the element comes into the window. "margin" makes the window larger or smaller.
const when = (element, margin, then, threshold = 0) => { const watch = new IntersectionObserver((entries) => { if (!entries.some((entry) => entry.isIntersecting)) return; watch.disconnect(); then(); }, { root: document, rootMargin: margin, threshold }); watch.observe(element); };

// How each page sees the city. "hours": the time by day and by night (0 sunrise, 0.4 day, 0.75 sunset, 1 night, 1.3 the next sunrise).
// "shot": the place of the camera. It turns around the city, rises above it, comes closer (zoom) or looks at another point (aim).
const SCENES = {
  index: { hours: [.03, 1] },
  about: { hours: [.1, .97], shot: { turn: -.46, rise: .12 } },
  programmes: { hours: [.3, 1.01], shot: { turn: .3, rise: .34 } },
  team: { hours: [.42, 1], shot: { turn: .6, rise: .2 } },
  gallery: { hours: [.48, .94], shot: { turn: -.6, rise: .15 } },
  blog: { hours: [.2, .99], shot: { turn: .1, rise: .5 } },
  contact: { hours: [.765, .92], shot: { turn: -.26, rise: .2 } },
  "get-involved": { hours: [0, 1.02], shot: { turn: .16, rise: .26 } },
  privacy: { hours: [.35, 1] },
};
const EVENING = [.82, 1]; // the hour in the part "Our impact", by day and by night
const scene = SCENES[document.body.dataset.page] || SCENES.privacy;

// ---------- Top bar: free over the sky, a floating bar once the page moves ----------
const bar = one("header"), settle = () => bar.classList.toggle("stuck", scrollY > 14);
addEventListener("scroll", settle, { passive: true }); settle();
const menuButton = one("#bg");
new MutationObserver(() => { menuButton.textContent = menuButton.getAttribute("aria-expanded") === "true" ? "Close" : "Menu"; }).observe(menuButton, { attributes: true, attributeFilter: ["aria-expanded"] });

// ---------- Day and night ----------
// The head of every page has already set the mode: the visitor's own choice, or else the setting of the device.
const CHOICE = "hopealive-mode", button = one(".daynight"), night = () => root.dataset.mode === "dark", hour = () => scene.hours[night() ? 1 : 0];
const chosen = () => { try { return localStorage.getItem(CHOICE); } catch { return null; } };
let city = null, impact = null; // the city at the top of the page, and the one in the evening
// Letters over the sky are dark by day and light from sunset to dawn.
const dusk = (now) => root.classList.toggle("late", now > .585 && now < 1.17), picture = () => root.classList.toggle("late", night()); // the still picture knows only day and night
function show() {
  button.setAttribute("aria-checked", String(night()));
  const colour = one('meta[name="theme-color"]'); if (colour) colour.content = night() ? "#0f0d29" : "#86cbea";
}
function setMode(mode) {
  if (mode !== "dark" && mode !== "light" || mode === root.dataset.mode) return;
  root.dataset.mode = mode; show();
  if (city) { city.time(hour(), 1700); city.lights(night() ? 1 : 0, 1700); } else picture();
  if (impact) impact();
}
const flip = () => { const mode = night() ? "light" : "dark"; try { localStorage.setItem(CHOICE, mode); } catch { /* then the choice lasts for this page */ } setMode(mode); };
show(); button.onclick = flip;
addEventListener("storage", (event) => { if (event.key === CHOICE) setMode(event.newValue); }); // the same website in another tab
const device = matchMedia("(prefers-color-scheme: dark)"), follow = () => { if (!chosen()) setMode(root.dataset.theme || (device.matches ? "dark" : "light")); };
device.addEventListener("change", follow); new MutationObserver(follow).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

// ---------- The 3D city ----------
let library = null;
const load = () => library ||= new Promise((done) => {
  const script = document.createElement("script"); script.src = "city.js";
  script.onload = () => done(window.HopeCity || null); script.onerror = () => done(null); document.head.append(script);
});
// "options" is asked again each time, and "use" gets the city, or null while there is none.
// Phones sometimes take the 3D away from a page to save memory. Then the city comes back once, as it would be now.
async function build(host, options, use, first = true) {
  const flat = () => host.classList.add("flat"); // the still picture takes its place
  const engine = await load(), mode = root.dataset.mode, made = engine && await engine.mount(host, { ...options(), ...(first ? {} : { standing: true, from: null }), onLost: () => { use(null); if (first) setTimeout(() => build(host, options, use, false), 900); else flat(); } });
  if (!made) flat();
  use(made);
  if (made && mode !== root.dataset.mode) { const now = options(); made.time(now.time, 900); made.lights(now.lights, 900); } // switched while the city was being prepared
}
// On a narrow screen the city stands below the title, however long the title is.
const below = (title, host) => () => {
  if (innerWidth > 860) return 104;
  const text = document.createRange(); text.selectNodeContents(title);
  return text.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 14;
};
// On a wide screen it stands beside the title, and never behind it.
const beside = (title, host) => () => { const text = document.createRange(); text.selectNodeContents(title); return text.getBoundingClientRect().right - host.getBoundingClientRect().left; };
// The towers rise once. On the way from page to page they stay: every page notes how it left the city,
// and the next one starts from there, flies to its own view and lets the day go on.
const NOTE = "hopealive-city";
const remember = () => { if (city) try { sessionStorage.setItem(NOTE, JSON.stringify({ at: Date.now(), ...city.state() })); } catch { /* the next page then starts by itself */ } };
const recall = () => { try { const note = JSON.parse(sessionStorage.getItem(NOTE)); return note && Date.now() - note.at < 10000 && Number.isFinite(note.time) ? note : null; } catch { return null; } };
addEventListener("pageswap", remember); addEventListener("pagehide", remember);
addEventListener("pageshow", (event) => { // back on a page that the browser had kept
  if (!event.persisted) return; const note = recall(); setMode(chosen()); if (note && city) city.comeFrom(note);
});
const from = still ? null : recall(), standing = Boolean(from) || document.referrer.startsWith(location.origin);
// While one page changes into the next, the last picture of the city waits (site.css) until the new one is drawn.
const changing = () => root.getAnimations({ subtree: true }).some((animation) => String(animation.effect.pseudoElement).startsWith("::view-transition"));
const host = one(".hero .city, .top .city"), title = one(".hero h1, .top h1");
if (host) {
  const hint = document.createElement("span"); hint.className = "turn-hint"; hint.setAttribute("aria-hidden", "true"); const say = () => { hint.textContent = hasMouse ? "Drag to turn the city, or click the " + (night() ? "moon" : "sun") : "Turn the city with your finger"; }; say(); new MutationObserver(say).observe(root, { attributes: true, attributeFilter: ["data-mode"] });
  dusk(from ? from.time : hour()); if (from) host.style.background = from.sky;
  build(host, () => ({
    time: hour(), lights: night() ? 1 : 0, shot: scene.shot, standing, from, followScroll: true, top: below(title, host), clear: beside(title, host), onTime: dusk, onSky: flip,
    onDraw: () => { if (changing()) host.classList.add("city-now"); root.classList.add("city-here"); },
  }), (made) => {
    city = made; host.city = made;
    if (made) { dusk(made.state().time); if (one(".hero") && !still) host.append(hint); return; }
    hint.remove(); picture(); host.style.background = ""; root.classList.add("city-here");
  });
}

// ---------- Evening: the sun goes down and one light comes on for each of them ----------
function evening(stats) {
  const section = one(".evening"), host = section && one(".city", section); if (!host || section.hidden) return;
  const text = stats.map((stat) => String(stat.n).trim()), numbers = text.map((n) => parseFloat(n.replace(/[^\d.]/g, "")) || 0);
  const buttons = all("[data-stat]", section), figures = buttons.map((button) => one("b", button));
  const says = document.createElement("p"); says.className = "says"; says.hidden = true; says.setAttribute("aria-hidden", "true"); host.append(says);
  const count = (part) => figures.forEach((figure, i) => { figure.textContent = part >= 1 ? text[i] : text[i].replace(/[\d.,]+/, Math.round(numbers[i] * part).toLocaleString("en-GB")); });
  let city = null, reached = still;
  const now = () => EVENING[night() ? 1 : 0] - (reached ? 0 : night() ? .06 : .14);
  const choose = (index) => {
    const chosen = city && city.focused !== index ? index : null; if (city) city.focus(chosen);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === chosen)));
    says.hidden = chosen === null; if (chosen !== null) says.textContent = text[chosen] + " " + stats[chosen].l.trim();
  };
  buttons.forEach((button, i) => { button.onclick = () => choose(i); });
  // This second city begins when the visitor comes near it, so that the page starts with only one.
  when(section, "100% 0px", () => build(host, () => ({
    numbers, time: now(), lights: reached ? 1 : 0, x: .45, bare: innerWidth > 860 ? 5.2 : 99, standing: true, shot: { rise: .14 }, y: innerWidth > 860 ? -.5 : -.56, top: () => innerWidth > 860 ? 112 : 26,
    onPick: choose, onLights: count, onSky: flip, onPaint: (air, ground) => { if (innerWidth <= 860) { section.style.setProperty("--air", air); section.style.setProperty("--ground", ground); } },
  }), (made) => {
    city = made; section.city = made; const note = one("#lights-note");
    note.hidden = !city; if (!city) { impact = null; reached = true; choose(null); count(1); return; }
    impact = () => city.time(now(), 1700);
    if (city.perLight > 1) note.textContent = note.textContent.replace("One light for each of them.", "One light for every " + city.perLight + " of them.");
    if (reached) return;
    if (section.getBoundingClientRect().top > innerHeight) count(0);
    when(host, "0px 0px -38% 0px", () => { if (reached) return; reached = true; city.time(now(), 3600); city.lights(1, 4600); });
  }));
}

// ---------- Doors ----------
function doors() {
  const row = all(".doors .door");
  const swing = (door, open) => { door.classList.toggle("open", open); door.classList.remove("ajar"); one(".leaf", door).setAttribute("aria-expanded", String(open)); one(".room", door).inert = !open; };
  row.forEach((door) => { one(".leaf", door).onclick = () => { const open = !door.classList.contains("open"); row.forEach((other) => { if (other !== door && other.classList.contains("open")) swing(other, false); }); swing(door, open); }; });
  if (still) { all(".pill .door").forEach((door) => door.classList.add("open")); return; }
  if (row.length) { // one door moves a little, to show that they open
    when(row[0], "0px", () => { setTimeout(() => { if (!one(".doors .open")) row[0].classList.add("ajar"); }, 500); setTimeout(() => row[0].classList.remove("ajar"), 2100); }, .7);
  }
  all(".pill .door").forEach((door) => when(door, "0px", () => setTimeout(() => door.classList.add("open"), 250), .5));
}

// ---------- The curved wall of windows ----------
function wall() {
  const strip = one(".strip"); if (!strip || !strip.children.length) return;
  const windows = [...strip.children], bend = () => { const middle = strip.scrollLeft + strip.clientWidth / 2; windows.forEach((item) => { const p = within((item.offsetLeft + item.offsetWidth / 2 - middle) / strip.clientWidth, -1, 1); item.style.setProperty("--p", p.toFixed(3)); item.style.setProperty("--off", Math.abs(p).toFixed(3)); }); };
  if (!still) { let asked = 0; strip.addEventListener("scroll", () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; bend(); }); }, { passive: true }); new ResizeObserver(bend).observe(strip); }
  all("[data-step]").forEach((button) => { button.onclick = () => strip.scrollBy({ left: Number(button.dataset.step) * (windows[0].offsetWidth + 28), behavior: still ? "auto" : "smooth" }); });
}

// ---------- What follows the mouse and the scrolling: the depth of the windows, the gallery wall, the words of the mission ----------
function follower() {
  if (still) return;
  const text = one(".mission > span"), large = text && !text.closest(".two") ? text : null;
  if (large) { // each word gets its own light
    const words = large.textContent.trim().split(/\s+/); large.style.setProperty("--n", words.length); large.style.setProperty("--lit", 0);
    large.replaceChildren(...words.flatMap((word, i) => { const span = document.createElement("span"); span.style.setProperty("--i", i); span.textContent = word; return [span, " "]; }));
  }
  const seen = new Set(), watch = new IntersectionObserver((entries) => entries.forEach((entry) => seen[entry.isIntersecting ? "add" : "delete"](entry.target)), { root: document, rootMargin: "80px" });
  all(".deep, .gal").concat(large || []).forEach((element) => watch.observe(element));
  let asked = 0, mouse = null;
  const look = () => {
    asked = 0; const half = [innerWidth / 2, innerHeight / 2];
    for (const element of seen) {
      const box = element.getBoundingClientRect(), middle = [box.left + box.width / 2, box.top + box.height / 2];
      if (element === large) { element.style.setProperty("--lit", within((innerHeight * .86 - box.top) / (box.height + innerHeight * .34), 0, 1.02).toFixed(3)); continue; }
      const x = mouse ? within((mouse[0] - middle[0]) / half[0], -1, 1) : 0, y = within(((mouse ? mouse[1] : half[1]) - middle[1]) / half[1], -1, 1), wall = element.matches(".gal");
      if (wall && !mouse) continue;
      element.style.setProperty(wall ? "--lean" : "--x", x.toFixed(3)); element.style.setProperty(wall ? "--nod" : "--y", y.toFixed(3));
    }
  };
  const ask = () => { if (!asked) asked = requestAnimationFrame(look); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); setTimeout(ask, 60);
  if (hasMouse) addEventListener("pointermove", (event) => { mouse = [event.clientX, event.clientY]; ask(); }, { passive: true });
}

document.addEventListener("hopealive:ready", ({ detail }) => {
  const title = one(".hero h1");
  if (title) { // three sentences, three lines
    const lines = title.textContent.match(/[^.!?]+[.!?]+/g);
    if (lines && lines.length > 1) title.replaceChildren(...lines.map((line) => { const span = document.createElement("span"); span.textContent = line.trim() + " "; return span; }));
  }
  evening(detail.stats || []); doors(); wall(); follower();
  dispatchEvent(new Event("resize"));
}, { once: true });
})();
