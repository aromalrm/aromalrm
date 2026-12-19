// Draws the animated profile banner: a pixel boxing cat that pops up, says hi,
// puts on its headband, then knocks out the last 7 days of contributions.
//
//   GITHUB_TOKEN=... node scripts/generate-pet.mjs
//
// Writes pet/pet-light.svg and pet/pet-dark.svg. Without a token (or if the
// API call fails) it draws the scene without numbers instead of making any up.
// Zero dependencies; needs Node 18+.

import { mkdirSync, writeFileSync } from "node:fs";

const LOGIN = process.env.GH_LOGIN || "aromalrm";
const OUT_DIR = new URL("../pet/", import.meta.url);

// ─── data ────────────────────────────────────────────────────────────────────

async function fetchDays() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return null;
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { login: LOGIN } }),
    });
    const json = await res.json();
    const weeks = json?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
    if (!weeks) throw new Error(JSON.stringify(json.errors ?? json).slice(0, 300));
    return weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount }));
  } catch (err) {
    console.error("contribution fetch failed, drawing without numbers:", err.message);
    return null;
  }
}

function summarise(days) {
  if (!days?.length) return null;
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const week = sorted.slice(-7);
  const total = week.reduce((s, d) => s + d.count, 0);
  // Streak counts back from today; an empty today doesn't break it yet.
  let i = sorted.length - 1;
  if (sorted[i].count === 0) i--;
  let streak = 0;
  for (; i >= 0 && sorted[i].count > 0; i--) streak++;
  return { week, total, streak };
}

// ─── art ─────────────────────────────────────────────────────────────────────

const W = 830;
const H = 300;
const PX = 7; // size of one sprite pixel
const CAT_X = 150;
const CAT_Y = 72;

// k outline · w fur · s darker stripe · p pink · e eye shine · r glove · g glove shine · h headband
const IDLE = [
  "...kk........kk.......",
  "..kpwk......kwpk......",
  "..kppwkkkkkkwppk......",
  "..kwwwwssswwwwwk......",
  ".kwwwwwwwwwwwwwwk.....",
  ".kwwkkwwwwwwkkwwk.....",
  ".kwwkewwwwwwkewwk.....",
  ".kwwwwwwppwwwwwwk.....",
  "..kwwwwkwwkwwwwk......",
  "...kkwwwwwwwwkk.......",
  "....kwwwwwwwwk.krrk...",
  "...kwswwwwwwswkrgrrk..",
  "...kwwwwwwwwwwkrrrrk..",
  "...kwswwwwwwswwkrrk...",
  "...kwwwwwwwwwwwk......",
  "...kwwwwwwwwwwwk......",
  "....kwwkkkkkwwk.......",
  "....kwwk...kwwk.......",
  "....kkkk...kkkk.......",
];

const PUNCH = [
  "...kk........kk..........",
  "..kpwk......kwpk.........",
  "..kppwkkkkkkwppk.........",
  "..kwwwwssswwwwwk.........",
  ".kwwwwwwwwwwwwwwk........",
  ".kwwkkwwwwwwkkwwk........",
  ".kwwkewwwwwwkewwk........",
  ".kwwwwwwppwwwwwwk........",
  "..kwwwwkwwkwwwwk.........",
  "...kkwwwwwwwwkk...krrrk..",
  "....kwwwwwwwwkkkkkrgrrrk.",
  "...kwswwwwwwwwwwwkrrrrrk.",
  "...kwwwwwwwwwkkkkkrrrrrk.",
  "...kwswwwwwwswk...krrrk..",
  "...kwwwwwwwwwwwk.........",
  "...kwwwwwwwwwwwk.........",
  "....kwwkkkkkwwk..........",
  "....kwwk...kwwk..........",
  "....kkkk...kkkk..........",
];

const HEADBAND = [
  "......................",
  "......................",
  "......................",
  "..khhhhhhhhhhhhk......",
  ".khhhhhhhhhhhhhhkhh...",
  "..................hh..",
];

const THEMES = {
  light: {
    bg: "#ffffff", ink: "#1f2328", muted: "#59636e", rope: "#d1d9e0", ropeHi: "#cf222e",
    floor: "#eff2f5", bubble: "#ffffff", bubbleInk: "#1f2328",
    k: "#1f2328", w: "#f6f8fa", s: "#c9d1d9", p: "#ff8fa3", e: "#ffffff", r: "#cf222e", g: "#ff8182", h: "#cf222e",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
  dark: {
    bg: "#0d1117", ink: "#e6edf3", muted: "#9198a1", rope: "#30363d", ropeHi: "#f85149",
    floor: "#161b22", bubble: "#161b22", bubbleInk: "#e6edf3",
    k: "#010409", w: "#e6edf3", s: "#9198a1", p: "#ff8fa3", e: "#ffffff", r: "#da3633", g: "#ff7b72", h: "#da3633",
    levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
};

function sprite(rows, t) {
  let out = "";
  rows.forEach((row, y) => {
    // merge runs of the same colour into one rect to keep the file small
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let n = 1;
      while (row[x + n] === c) n++;
      if (c !== ".") out += `<rect x="${x * PX}" y="${y * PX}" width="${n * PX}" height="${PX}" fill="${t[c]}"/>`;
      x += n;
    }
  });
  return out;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function bubble(x, y, text, t, cls) {
  const w = text.length * 9.6 + 28;
  return `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="38" rx="8" fill="${t.bubble}" stroke="${t.ink}" stroke-width="2.5"/>` +
    `<path d="M${x + 22} ${y + 37} l-6 14 l18 -14 z" fill="${t.bubble}" stroke="${t.ink}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<rect x="${x + 17}" y="${y + 33}" width="19" height="5" fill="${t.bubble}"/>` +
    `<text x="${x + 14}" y="${y + 25}" class="t" fill="${t.bubbleInk}">${esc(text)}</text></g>`;
}

// ─── scene ───────────────────────────────────────────────────────────────────

const LOOP = 14; // seconds
const PUNCH_START = 0.44;
const PUNCH_END = 0.8;

function render(theme, stats) {
  const t = THEMES[theme];
  const floorY = CAT_Y + IDLE.length * PX;
  const colX0 = 420;
  const colGap = 52;
  const block = 22;

  // 7 columns, one per day; height and colour follow that day's count
  const week = stats?.week ?? Array.from({ length: 7 }, () => ({ count: 2 }));
  const max = Math.max(1, ...week.map((d) => d.count));
  const cols = week.map((d, i) => {
    const h = d.count === 0 ? 1 : Math.max(1, Math.min(5, Math.ceil((d.count / max) * 5)));
    const level = d.count === 0 ? 0 : Math.min(4, Math.ceil((d.count / max) * 4));
    let blocks = "";
    for (let j = 0; j < h; j++) {
      blocks += `<rect x="${colX0 + i * colGap}" y="${floorY - (j + 1) * (block + 3)}" width="${block}" height="${block}" rx="4" fill="${t.levels[stats ? level : 1]}"/>`;
    }
    return `<g class="col c${i}" style="transform-origin:${colX0 + i * colGap + block / 2}px ${floorY}px">${blocks}</g>`;
  });

  // each column drops in at the start, then gets knocked out in turn during the punch phase
  const pct = (f) => `${(f * 100).toFixed(2)}%`;
  const knock = cols.map((_, i) => {
    const hit = PUNCH_START + 0.03 + i * ((PUNCH_END - PUNCH_START - 0.05) / 7);
    const dir = i % 2 ? -1 : 1;
    return `@keyframes k${i}{0%{transform:translateY(-260px);opacity:0}` +
      `${pct(0.01 + i * 0.007)}{transform:translateY(-260px);opacity:0}` +
      `${pct(0.05 + i * 0.007)}{transform:translateY(0);opacity:1}` +
      `${pct(hit)}{transform:translate(0,0) rotate(0);opacity:1}` +
      `${pct(hit + 0.04)}{transform:translate(${260 + i * 10}px,${-120 * dir - 40}px) rotate(${dir * 200}deg);opacity:0}` +
      `100%{transform:translate(${260 + i * 10}px,${-120 * dir - 40}px);opacity:0}}` +
      `.c${i}{animation:k${i} ${LOOP}s linear infinite}`;
  });

  // the cat steps up to each column just before it lands the punch, then walks back
  const reach = CAT_X + PUNCH[10].length * PX - 6;
  let walk = `@keyframes walk{0%,${pct(PUNCH_START)}{transform:translateX(0)}`;
  cols.forEach((_, i) => {
    const hit = PUNCH_START + 0.03 + i * ((PUNCH_END - PUNCH_START - 0.05) / 7);
    const off = colX0 + i * colGap - reach;
    walk += `${pct(hit - 0.012)}{transform:translateX(${off}px)}${pct(hit + 0.012)}{transform:translateX(${off}px)}`;
  });
  walk += `${pct(PUNCH_END + 0.04)},100%{transform:translateX(0)}}.walk{animation:walk ${LOOP}s ease-in-out infinite}`;

  const pows = cols.map((_, i) => {
    const hit = PUNCH_START + 0.03 + i * ((PUNCH_END - PUNCH_START - 0.05) / 7);
    return {
      css: `@keyframes p${i}{0%,${pct(hit - 0.001)}{opacity:0;transform:scale(.4)}${pct(hit)}{opacity:1;transform:scale(1.15)}${pct(hit + 0.025)}{opacity:0;transform:scale(1)}100%{opacity:0}}` +
        `.p${i}{animation:p${i} ${LOOP}s linear infinite;transform-box:fill-box;transform-origin:center}`,
      svg: `<text class="pow p${i}" x="${colX0 + i * colGap - 6}" y="${floorY - 140}" fill="${t.ropeHi}">${i % 2 ? "bam!" : "pow!"}</text>`,
    };
  });

  const total = stats ? `${stats.total} contribution${stats.total === 1 ? "" : "s"}` : null;
  const label = stats
    ? `knocked out ${total} this week · ${stats.streak} day streak`
    : "knocking out this week's contributions";

  const title = `a pixel boxing cat pops up, says hi, i'm aromal, puts on its headband for gtm engineer, then ${label}`;

  const css = `
.t{font:600 16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.stat{font:500 14px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.pow{font:800 20px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;opacity:0}
.cat{animation:pop ${LOOP}s cubic-bezier(.3,1.4,.5,1) infinite}
@keyframes pop{0%,8%{transform:translateY(240px)}14%,90%{transform:translateY(0)}96%,100%{transform:translateY(240px)}}
.breathe{animation:breathe 1.6s steps(2) infinite}
@keyframes breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
.idle{animation:idle ${LOOP}s steps(1) infinite}
@keyframes idle{0%{opacity:1}${pct(PUNCH_START)}{opacity:0}${pct(PUNCH_END)}{opacity:1}}
.fight{opacity:0;animation:fight ${LOOP}s steps(1) infinite}
@keyframes fight{0%{opacity:0}${pct(PUNCH_START)}{opacity:1}${pct(PUNCH_END)}{opacity:0}}
.ja{animation:ja .5s steps(1) infinite}.jb{animation:jb .5s steps(1) infinite}
@keyframes ja{0%{opacity:1}50%{opacity:0}}@keyframes jb{0%{opacity:0}50%{opacity:1}}
.band{opacity:0;animation:band ${LOOP}s ease-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes band{0%,34%{opacity:0;transform:translateY(-60px)}38%{opacity:1;transform:translateY(0)}90%{opacity:1}96%,100%{opacity:0}}
.b1,.b2,.b3{opacity:0}
.b1{animation:b1 ${LOOP}s steps(1) infinite}@keyframes b1{0%{opacity:0}15%{opacity:1}33%{opacity:0}}
.b2{animation:b2 ${LOOP}s steps(1) infinite}@keyframes b2{0%{opacity:0}36%{opacity:1}${pct(PUNCH_START + 0.06)}{opacity:0}}
.b3{animation:b3 ${LOOP}s steps(1) infinite}@keyframes b3{0%{opacity:0}${pct(PUNCH_END + 0.01)}{opacity:1}90%{opacity:0}}
${walk}
${knock.join("\n")}
${pows.map((p) => p.css).join("\n")}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.cat,.walk,.col{transform:none}.idle,.b1{opacity:1}}
`;

  // ring: floor + three ropes behind everything
  const ring =
    `<rect x="40" y="${floorY}" width="${W - 80}" height="14" rx="3" fill="${t.floor}"/>` +
    [0, 1, 2].map((r) => `<line x1="60" x2="${W - 60}" y1="${floorY - 46 - r * 46}" y2="${floorY - 46 - r * 46}" stroke="${r === 2 ? t.ropeHi : t.rope}" stroke-width="3" stroke-linecap="round"/>`).join("") +
    `<rect x="52" y="${floorY - 150}" width="10" height="150" rx="3" fill="${t.rope}"/>` +
    `<rect x="${W - 62}" y="${floorY - 150}" width="10" height="150" rx="3" fill="${t.rope}"/>`;

  const catGroup =
    `<g class="cat" shape-rendering="crispEdges"><g class="walk"><g transform="translate(${CAT_X} ${CAT_Y})"><g class="breathe">` +
    `<g class="idle">${sprite(IDLE, t)}</g>` +
    `<g class="fight"><g class="ja">${sprite(IDLE, t)}</g><g class="jb">${sprite(PUNCH, t)}</g></g>` +
    `<g class="band">${sprite(HEADBAND, t)}</g>` +
    `</g></g></g></g>`;

  // clip so the cat can hide below the ring floor between loops
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>${css}</style>` +
    `<defs><clipPath id="stage"><rect x="0" y="0" width="${W}" height="${floorY}"/></clipPath></defs>` +
    `<rect width="${W}" height="${H}" rx="12" fill="${t.bg}"/>` +
    ring +
    `<g clip-path="url(#stage)">${catGroup}${cols.join("")}</g>` +
    pows.map((p) => p.svg).join("") +
    bubble(CAT_X + 70, CAT_Y - 58, "hi, i'm aromal", t, "b1") +
    bubble(CAT_X + 70, CAT_Y - 58, "gtm engineer mode: on", t, "b2") +
    bubble(CAT_X + 70, CAT_Y - 58, "ship. measure. repeat.", t, "b3") +
    `<text x="${W / 2}" y="${floorY + 46}" text-anchor="middle" class="stat" fill="${t.muted}">${esc(label)}</text>` +
    `</svg>`;
}

// ─── main ────────────────────────────────────────────────────────────────────

const stats = summarise(await fetchDays());
mkdirSync(OUT_DIR, { recursive: true });
for (const theme of ["light", "dark"]) {
  writeFileSync(new URL(`pet-${theme}.svg`, OUT_DIR), render(theme, stats));
}
console.log(stats ? `week: ${stats.total}, streak: ${stats.streak}` : "drew without numbers (no data)");
