// Draws the animated profile banner: a tiny pixel captain naps until a commit
// drops in, wakes up, eats it, says hi, puts on its shades for the job title,
// and a stats panel shows what it was fed this week.
//
//   GITHUB_TOKEN=... node scripts/generate-pet.mjs
//
// Writes pet/pet-light.svg and pet/pet-dark.svg. Without a token (or if the
// API call fails) the numbers show as "—" instead of being made up.
// Zero dependencies; needs Node 18+.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const LOGIN = process.env.GH_LOGIN || "aromalrm";
const OUT_DIR = new URL("../pet/", import.meta.url);
const SPRITE = readFileSync(new URL("../assets/captain-sprite.png", import.meta.url));

// what the speech bubble types out, one line at a time; [text, highlighted?]
const LINES = [
  [["hi, i'm ", false], ["aromal", true]],
  [["gtm engineer", false]],
  [["in bengaluru", false]],
];

// ─── data ────────────────────────────────────────────────────────────────────

async function fetchStats() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return null;
  const query = `query($login:String!){user(login:$login){createdAt contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { login: LOGIN } }),
    });
    const json = await res.json();
    const user = json?.data?.user;
    const weeks = user?.contributionsCollection?.contributionCalendar?.weeks;
    if (!weeks) throw new Error(JSON.stringify(json.errors ?? json).slice(0, 300));
    const days = weeks
      .flatMap((w) => w.contributionDays)
      .map((d) => ({ date: d.date, count: d.contributionCount }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const week = days.slice(-7).reduce((s, d) => s + d.count, 0);
    // streak counts back from today; an empty today doesn't break it yet
    let i = days.length - 1;
    if (days[i].count === 0) i--;
    let streak = 0;
    for (; i >= 0 && days[i].count > 0; i--) streak++;
    const age = Math.floor((Date.now() - Date.parse(user.createdAt)) / 86400000);
    return { week, streak, age };
  } catch (err) {
    console.error("contribution fetch failed, drawing without numbers:", err.message);
    return null;
  }
}

// ─── layout ──────────────────────────────────────────────────────────────────

const W = 830;
const H = 330;
const LOOP = 12; // seconds
const SCENE = { x: 28, y: 54, w: 472, h: 252 };
const PX = 3; // one sprite pixel on screen
const SPRITE_W = SPRITE.readUInt32BE(16) * PX;
const SPRITE_H = SPRITE.readUInt32BE(20) * PX;
const CAPTAIN_X = SCENE.x + 44;
const CAPTAIN_Y = SCENE.y + SCENE.h - SPRITE_H + 6; // feet sit just past the scene's bottom edge
// eye centres in sprite pixels, as scripts/draw-captain.py draws them
const EYES = [[15.5, 25], [29.5, 25]];

const C = {
  card: "#000000", border: "#262626", scene: "#0d0d0d", sceneEdge: "#f97316", dot: "#262626",
  cloud: "#2b2b2b", label: "#f97316", value: "#ffffff", muted: "#a3a3a3",
  bubble: "#ffffff", bubbleFaded: "#e5e5e5", ink: "#0a0a0a", name: "#ea580c",
  commit: "#f97316", love: "#f97316", loveOff: "#333333", glasses: "#0a0a0a", lens: "#1c1410",
};

const pct = (f) => `${(f * 100).toFixed(2)}%`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

// timeline, as fractions of the loop
const T = {
  drop: 0.08, // commit starts falling
  wake: 0.16, // captain pops up and eats it
  hi: 0.22, // bubble opens, line 1 starts typing
  lineStep: 0.12, // each further line starts this much later
  glasses: 0.34, // shades go on as line 2 starts
  fade: 0.86, // bubble dims
  sleep: 0.93, // captain sinks back to sleep
};

function pixelCloud(x, y) {
  const r = (dx, dy, w, h) => `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="${h}" fill="${C.cloud}"/>`;
  return r(8, 0, 12, 4) + r(4, 4, 24, 4) + r(0, 8, 40, 5);
}

function glasses() {
  // dark shades: two square frames with tinted lenses and a bridge, on the sprite's pixel grid
  const [[lx, ly], [rx]] = EYES;
  const fw = 9, fh = 7, t = 1.4;
  const frame = (cx) => {
    const x = (cx - fw / 2) * PX, y = (ly - fh / 2) * PX, w = fw * PX, h = fh * PX, s = t * PX;
    return `<path fill="${C.glasses}" fill-rule="evenodd" d="M${x} ${y}h${w}v${h}h${-w}z M${x + s} ${y + s}v${h - 2 * s}h${w - 2 * s}v${-(h - 2 * s)}z"/>` +
      `<rect x="${x + s}" y="${y + s}" width="${w - 2 * s}" height="${h - 2 * s}" fill="${C.lens}" opacity=".94"/>` +
      `<rect x="${x + s + PX}" y="${y + s + PX * 0.6}" width="${PX * 1.4}" height="${PX}" fill="#ffffff" opacity=".55"/>`;
  };
  const bridgeX = (lx + fw / 2) * PX, bridgeW = (rx - lx - fw) * PX;
  return frame(lx) + frame(rx) +
    `<rect x="${bridgeX}" y="${(ly - 1.5) * PX}" width="${bridgeW}" height="${1.4 * PX}" fill="${C.glasses}"/>` +
    `<rect x="${(lx - fw / 2 - 2.5) * PX}" y="${(ly - fh / 2 + 0.6) * PX}" width="${2.5 * PX}" height="${1.2 * PX}" fill="${C.glasses}"/>` +
    `<rect x="${(rx + fw / 2) * PX}" y="${(ly - fh / 2 + 0.6) * PX}" width="${2.5 * PX}" height="${1.2 * PX}" fill="${C.glasses}"/>`;
}

function render(stats) {
  const awake = !stats || stats.week > 0; // no commits this week: it just naps
  const love = stats ? Math.max(1, Math.min(10, Math.round(stats.week / 5) || 1)) : 7;
  const fmt = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  // ── speech bubble with typed lines ──
  const bx = CAPTAIN_X + SPRITE_W + 26, by = SCENE.y + 22, bw = SCENE.x + SCENE.w - 12 - bx, bh = 116;
  const lineY = (i) => by + 34 + i * 33;
  const charW = 12.2;
  let typed = "";
  let typeCss = "";
  LINES.forEach((parts, i) => {
    const text = parts.map((p) => p[0]).join("");
    const start = T.hi + i * T.lineStep;
    const end = start + Math.min(0.08, text.length * 0.006);
    const width = text.length * charW + 4;
    typeCss += `@keyframes ty${i}{0%,${pct(start)}{width:0}${pct(end)},100%{width:${width}px}}` +
      `#tc${i} rect{animation:ty${i} ${LOOP}s steps(${text.length}) infinite}`;
    let tspans = "";
    parts.forEach(([s, hl]) => (tspans += `<tspan fill="${hl ? C.name : C.ink}">${esc(s)}</tspan>`));
    typed += `<clipPath id="tc${i}"><rect x="${bx + 14}" y="${lineY(i) - 24}" height="32" width="0"/></clipPath>` +
      `<text x="${bx + 16}" y="${lineY(i)}" class="say" clip-path="url(#tc${i})" xml:space="preserve">${tspans}</text>`;
  });

  // ── love meter: the last three boxes light up as the captain wakes and talks ──
  const beats = [T.wake, T.hi + 0.02, T.glasses];
  let loveBoxes = "";
  let loveCss = "";
  for (let i = 0; i < 10; i++) {
    const x = 644 + i * 16;
    const beat = i - (love - 3);
    const lit = i < love;
    if (lit && awake && beat >= 0) {
      loveCss += `@keyframes lv${i}{0%,${pct(beats[beat])}{fill:transparent}${pct(beats[beat] + 0.004)},${pct(T.sleep)}{fill:${C.love}}${pct(T.sleep + 0.004)},100%{fill:transparent}}.lv${i}{animation:lv${i} ${LOOP}s steps(1) infinite}`;
      loveBoxes += `<rect class="lv${i}" x="${x}" y="191" width="11" height="11" fill="transparent" stroke="${C.love}" stroke-width="1.5"/>`;
    } else {
      loveBoxes += `<rect x="${x}" y="191" width="11" height="11" fill="${lit ? C.love : "transparent"}" stroke="${lit ? C.love : C.loveOff}" stroke-width="1.5"/>`;
    }
  }

  const sunk = SPRITE_H - 26; // how far it sinks so only the top of its head peeks out
  const commitFall = CAPTAIN_Y + 12 - (SCENE.y + 30);
  const css = `
.lbl{font:700 10px ${MONO};letter-spacing:1.6px;fill:${C.label}}
.val{font:500 13px ${MONO};fill:${C.value}}
.foot{font:400 13px ${MONO};fill:${C.muted}}
.say{font:700 20px ${MONO}}
.z{font:700 14px ${MONO};fill:${C.value}}
.plus{font:700 13px ${MONO};fill:${C.value}}
.captain{animation:pop ${LOOP}s infinite}
@keyframes pop{0%,${pct(T.wake)}{transform:translateY(${sunk}px);animation-timing-function:cubic-bezier(.2,1.6,.4,1)}${pct(T.wake + 0.03)},${pct(T.sleep)}{transform:translateY(0);animation-timing-function:ease-in}${pct(T.sleep + 0.05)},100%{transform:translateY(${sunk}px)}}
.bob{animation:bob 1.4s steps(1) infinite}
@keyframes bob{0%{transform:translateY(0)}50%{transform:translateY(${PX}px)}}
.zz{animation:zz 1.5s ease-out infinite}
@keyframes zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(10px,-22px)}}
.zwrap{animation:zwrap ${LOOP}s steps(1) infinite}
@keyframes zwrap{0%{opacity:1}${pct(T.wake)}{opacity:0}${pct(T.sleep + 0.05)}{opacity:1}}
.commit{animation:commit ${LOOP}s infinite}
@keyframes commit{0%,${pct(T.drop)}{transform:translateY(0);opacity:0}${pct(T.drop + 0.005)}{transform:translateY(0);opacity:1;animation-timing-function:ease-in}${pct(T.wake + 0.02)}{transform:translateY(${commitFall}px);opacity:1}${pct(T.wake + 0.025)},100%{transform:translateY(${commitFall}px);opacity:0}}
.plus1{opacity:0;animation:plus1 ${LOOP}s infinite}
@keyframes plus1{0%,${pct(T.wake + 0.02)}{opacity:0;transform:translateY(0)}${pct(T.wake + 0.03)}{opacity:1}${pct(T.wake + 0.1)}{opacity:0;transform:translateY(-24px)}100%{opacity:0}}
.bubble{opacity:0;animation:bubble ${LOOP}s steps(1) infinite}
@keyframes bubble{0%{opacity:0}${pct(T.hi)}{opacity:1}${pct(T.sleep)}{opacity:0}}
.bfill{animation:bfill ${LOOP}s infinite}
@keyframes bfill{0%,${pct(T.fade)}{fill:${C.bubble}}${pct(T.fade + 0.02)},100%{fill:${C.bubbleFaded}}}
.specs{opacity:0;animation:specs ${LOOP}s infinite}
@keyframes specs{0%,${pct(T.glasses)}{opacity:0;transform:translateY(-${10 * PX}px)}${pct(T.glasses + 0.025)},${pct(T.sleep)}{opacity:1;transform:translateY(0)}${pct(T.sleep + 0.01)},100%{opacity:0}}
.m1{animation:m1 ${LOOP}s steps(1) infinite}.m2{opacity:0;animation:m2 ${LOOP}s steps(1) infinite}
@keyframes m1{0%{opacity:1}${pct(T.wake)}{opacity:0}${pct(T.sleep + 0.05)}{opacity:1}}
@keyframes m2{0%{opacity:0}${pct(T.wake)}{opacity:1}${pct(T.sleep + 0.05)}{opacity:0}}
.drift{animation:drift 6s ease-in-out infinite alternate}
@keyframes drift{from{transform:translateX(0)}to{transform:translateX(14px)}}
${typeCss}
${loveCss}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.captain{transform:none}.bubble,.specs,.m2{opacity:1}.m1,.zwrap,.commit{opacity:0}[id^=tc] rect{width:400px}[class^=lv]{fill:${C.love}}}
`;

  // dotted grid inside the scene
  const dots = `<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="${C.dot}"/></pattern>`;
  const spriteHref = `data:image/png;base64,${SPRITE.toString("base64")}`;
  const captainInner =
    `<g class="bob"><g transform="translate(${CAPTAIN_X} ${CAPTAIN_Y})">` +
    `<image width="${SPRITE_W}" height="${SPRITE_H}" href="${spriteHref}" xlink:href="${spriteHref}" style="image-rendering:pixelated;image-rendering:crisp-edges" preserveAspectRatio="none"/>` +
    `<g class="specs" shape-rendering="crispEdges">${glasses()}</g>` +
    `</g></g>`;
  const captain = awake
    ? `<g class="captain">${captainInner}</g>`
    : `<g transform="translate(0 ${sunk})">${captainInner}</g>`;

  const commitX = CAPTAIN_X + SPRITE_W / 2 - 7;
  const scene =
    `<rect x="${SCENE.x}" y="${SCENE.y}" width="${SCENE.w}" height="${SCENE.h}" fill="${C.scene}" stroke="${C.sceneEdge}" stroke-width="2"/>` +
    `<rect x="${SCENE.x}" y="${SCENE.y}" width="${SCENE.w}" height="${SCENE.h}" fill="url(#dots)"/>` +
    `<g class="drift">${pixelCloud(SCENE.x + 30, SCENE.y + 14)}${pixelCloud(SCENE.x + 340, SCENE.y + 10)}</g>` +
    `<g clip-path="url(#scene)">` +
    (awake ? `<rect class="commit" x="${commitX}" y="${SCENE.y + 30}" width="14" height="14" fill="${C.commit}"/>` : "") +
    captain +
    `</g>` +
    `<g${awake ? ' class="zwrap"' : ""}><text class="z zz" x="${CAPTAIN_X + SPRITE_W / 2 + 24}" y="${SCENE.y + SCENE.h - 30}">z</text></g>` +
    (awake ? `<text class="plus plus1" x="${commitX + 22}" y="${CAPTAIN_Y + 20}">+1</text>` : "");

  const bubble = awake
    ? `<g class="bubble"><path class="bfill" d="M${bx} ${by}h${bw}v${bh}h${-bw}v${-bh * 0.3}l-12 6l12 -16z" fill="${C.bubble}" stroke="${C.sceneEdge}" stroke-width="3" stroke-linejoin="miter"/>${typed}</g>`
    : "";

  const row = (y, label, value) => `<text x="532" y="${y}" class="lbl">${label}</text>` + (value ? `<text x="644" y="${y}" class="val">${value}</text>` : "");
  const panel =
    `<text x="28" y="38" class="lbl">YOUR CAPTAIN</text>` +
    `<text x="532" y="92" class="lbl">MOOD</text>` +
    (awake
      ? `<text x="644" y="92" class="val m1">sleepy</text><text x="644" y="92" class="val m2">happy</text>`
      : `<text x="644" y="92" class="val">sleepy</text>`) +
    row(120, "FED THIS WEEK", stats ? fmt(stats.week, "contribution") : "—") +
    row(148, "STREAK", stats ? fmt(stats.streak, "day") : "—") +
    row(176, "AGE", stats ? fmt(stats.age, "day") : "—") +
    row(201, "LOVE") + loveBoxes +
    `<text x="532" y="270" class="foot">it hoards my commits</text>` +
    `<text x="532" y="292" class="foot">no commits, it naps</text>`;

  const label = stats
    ? `it ate ${stats.week} contributions this week and is on a ${stats.streak} day streak`
    : "it eats my commits";
  const title = `a tiny pixel captain in a bicorne pops up when a commit drops in and says hi, i'm aromal, then puts on its shades for gtm engineer in bengaluru. ${label}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${css}</style>` +
    `<defs>${dots}<clipPath id="scene"><rect x="${SCENE.x}" y="${SCENE.y}" width="${SCENE.w}" height="${SCENE.h}"/></clipPath></defs>` +
    `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="14" fill="${C.card}" stroke="${C.border}" stroke-width="2"/>` +
    scene + bubble + panel +
    `</svg>`;
}

// ─── main ────────────────────────────────────────────────────────────────────

const stats = await fetchStats();
mkdirSync(OUT_DIR, { recursive: true });
const svg = render(stats);
// the card is dark in both themes, like a little handheld screen
for (const theme of ["light", "dark"]) writeFileSync(new URL(`pet-${theme}.svg`, OUT_DIR), svg);
console.log(stats ? `week: ${stats.week}, streak: ${stats.streak}, age: ${stats.age}` : "drew without numbers (no data)");
