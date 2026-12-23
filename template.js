// Depth and movement for the public pages. site.js fills in the content and then announces "hopealive:ready".
// Without this file, without 3D, or with "reduce motion" switched on, every text, photo and link is still there.
(() => {
"use strict";
const one = (query, root = document) => root.querySelector(query), all = (query, root = document) => [...root.querySelectorAll(query)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, hasMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

// The time of day at the top of each page: 0 sunrise, 0.4 day, 0.75 sunset, 1 night.
const TIMES = { about: .08, programmes: .3, team: .42, gallery: .56, blog: .2, contact: .98, "get-involved": 0, privacy: .35 };
const time = TIMES[document.body.dataset.page] ?? .3;

// ---------- Top bar: see-through over the sky, white once the page moves ----------
const bar = one("header"), settle = () => bar.classList.toggle("stuck", scrollY > 14);
addEventListener("scroll", settle, { passive: true }); settle();

const menuButton = one("#bg");
new MutationObserver(() => { menuButton.textContent = menuButton.getAttribute("aria-expanded") === "true" ? "Close" : "Menu"; }).observe(menuButton, { attributes: true, attributeFilter: ["aria-expanded"] });

// ---------- The 3D city ----------
let library = null;
const load = () => library ||= new Promise((done) => {
  const script = document.createElement("script"); script.src = "city.js";
  script.onload = () => done(window.HopeCity || null); script.onerror = () => done(null); document.head.append(script);
});
async function build(host, options) {
  const engine = await load(), city = engine && engine.mount(host, options);
  if (!city) host.classList.add("flat"); // the still picture takes its place
  return city;
}
// The towers rise once. On the way from page to page they stay.
const standing = document.referrer.startsWith(location.origin);
// On a narrow screen the city stands below the title, however long the title is.
const below = (title, host) => () => {
  if (innerWidth > 860) return 96;
  const text = document.createRange(); text.selectNodeContents(title);
  return text.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 16;
};
// On a wide screen it stands beside the title, and never behind it.
const beside = (title, host) => () => { const text = document.createRange(); text.selectNodeContents(title); return text.getBoundingClientRect().right - host.getBoundingClientRect().left; };
const hero = one(".hero .city"), top = one(".top");
if (hero) {
  const hint = document.createElement("span"); hint.className = "turn-hint"; hint.setAttribute("aria-hidden", "true"); hint.textContent = "Drag to turn the city";
  build(hero, { time: 0, standing, followScroll: true, top: below(one(".hero h1"), hero), clear: beside(one(".hero h1"), hero) }).then((city) => { if (city && !still) hero.append(hint); });
}
if (top) {
  const host = document.createElement("div"); host.className = "city"; top.prepend(host);
  if (time > .6) { top.classList.add("late"); document.body.classList.add("is-late"); }
  build(host, { time, standing, lights: time > .6 ? 1 : 0, followScroll: true, top: below(one("h1", top), host), clear: beside(one("h1", top), host) });
}

// ---------- Evening: the sun goes down and one light comes on for each of them ----------
function evening(stats) {
  const section = one(".evening"), host = section && one(".city", section); if (!host || section.hidden) return;
  const text = stats.map((stat) => String(stat.n).trim()), numbers = text.map((n) => parseFloat(n.replace(/[^\d.]/g, "")) || 0);
  const buttons = all("[data-stat]", section), figures = buttons.map((button) => one("b", button));
  const says = document.createElement("p"); says.className = "says"; says.hidden = true; says.setAttribute("aria-hidden", "true"); host.append(says);
  const count = (part) => figures.forEach((figure, i) => { figure.textContent = part >= 1 ? text[i] : text[i].replace(/[\d.,]+/, Math.round(numbers[i] * part).toLocaleString("en-GB")); });
  let city = null;
  const choose = (index) => {
    const chosen = city && city.focused !== index ? index : null; if (city) city.focus(chosen);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === chosen)));
    says.hidden = chosen === null; if (chosen !== null) says.textContent = text[chosen] + " " + stats[chosen].l.trim();
  };
  buttons.forEach((button, i) => { button.onclick = () => choose(i); });
  build(host, { numbers, time: still ? 1 : .8, lights: still ? 1 : 0, x: .43, bare: innerWidth > 860 ? 5.2 : 99, top: () => innerWidth > 860 ? 104 : 26, onPick: choose, onLights: count }).then((made) => {
    city = made; section.city = made; const note = one("#lights-note");
    if (!city) { note.hidden = true; return; }
    if (city.perLight > 1) note.textContent = note.textContent.replace("One light for each of them.", "One light for every " + city.perLight + " of them.");
    if (still) return;
    if (section.getBoundingClientRect().top > innerHeight) count(0);
    const watch = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) return; watch.disconnect(); city.time(1, 3400); city.lights(1, 4600); }, { rootMargin: "0px 0px -38% 0px" });
    watch.observe(host);
  });
}

// ---------- Doors ----------
function doors() {
  const row = all(".doors .door");
  const swing = (door, open) => { door.classList.toggle("open", open); door.classList.remove("ajar"); one(".leaf", door).setAttribute("aria-expanded", String(open)); one(".room", door).inert = !open; };
  row.forEach((door) => { one(".leaf", door).onclick = () => { const open = !door.classList.contains("open"); row.forEach((other) => { if (other !== door && other.classList.contains("open")) swing(other, false); }); swing(door, open); }; });
  if (still) { all(".pill .door").forEach((door) => door.classList.add("open")); return; }
  if (row.length) { // one door moves a little, to show that they open
    const watch = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) return; watch.disconnect(); setTimeout(() => { if (!one(".doors .open")) row[0].classList.add("ajar"); }, 500); setTimeout(() => row[0].classList.remove("ajar"), 2100); }, { threshold: .7 });
    watch.observe(row[0]);
  }
  const arrive = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { arrive.unobserve(entry.target); setTimeout(() => entry.target.classList.add("open"), 250); } }), { threshold: .6 });
  all(".pill .door").forEach((door) => arrive.observe(door));
}

// ---------- The curved wall of windows ----------
function wall() {
  const strip = one(".strip"); if (!strip || !strip.children.length) return;
  const windows = [...strip.children], bend = () => { const middle = strip.scrollLeft + strip.clientWidth / 2; windows.forEach((item) => { const p = Math.max(-1, Math.min(1, (item.offsetLeft + item.offsetWidth / 2 - middle) / strip.clientWidth)); item.style.setProperty("--p", p.toFixed(3)); item.style.setProperty("--off", Math.abs(p).toFixed(3)); }); };
  if (!still) { let asked = 0; strip.addEventListener("scroll", () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; bend(); }); }, { passive: true }); new ResizeObserver(bend).observe(strip); }
  all("[data-step]").forEach((button) => { button.onclick = () => strip.scrollBy({ left: Number(button.dataset.step) * (windows[0].offsetWidth + 26), behavior: still ? "auto" : "smooth" }); });
}

// ---------- Towers and the gallery wall turn a little towards the mouse ----------
function lean() {
  if (still || !hasMouse) return;
  const seen = new Set(), watch = new IntersectionObserver((entries) => entries.forEach((entry) => seen[entry.isIntersecting ? "add" : "delete"](entry.target)));
  all(".arch, .gal").forEach((element) => watch.observe(element));
  let asked = 0, x = 0, y = 0;
  addEventListener("pointermove", (event) => {
    x = event.clientX; y = event.clientY; if (asked) return;
    asked = requestAnimationFrame(() => { asked = 0; for (const element of seen) { const box = element.getBoundingClientRect(), part = (at, start, size, screen) => Math.max(-1, Math.min(1, (at - start - size / 2) / (screen / 2))); element.style.setProperty("--lean", part(x, box.left, box.width, innerWidth).toFixed(3)); element.style.setProperty("--nod", part(y, box.top, box.height, innerHeight).toFixed(3)); } });
  }, { passive: true });
}

document.addEventListener("hopealive:ready", ({ detail }) => {
  const title = one(".hero h1");
  if (title) { // three sentences, three lines
    const lines = title.textContent.match(/[^.!?]+[.!?]+/g);
    if (lines && lines.length > 1) title.replaceChildren(...lines.map((line) => { const span = document.createElement("span"); span.textContent = line.trim() + " "; return span; }));
  }
  evening(detail.stats || []); doors(); wall(); lean();
  dispatchEvent(new Event("resize"));
}, { once: true });
})();
