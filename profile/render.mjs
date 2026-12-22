import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Card } from './svg.mjs';
import { tracePortrait } from './trace.mjs';
import { writeDocuments } from './documents.mjs';

const file = path => new URL(path, import.meta.url);
const readJson = async path => JSON.parse(await readFile(file(path), 'utf8'));
const config = await readJson('./config.json');
const data = await readJson('./data/github.json').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return readJson('./github-public.json');
});
const portrait = config.portraitPaths
  ? await readJson(config.portraitPaths)
  : await tracePortrait(fileURLToPath(file(config.portrait)));
const full = 1280, half = 630;
const cards = new Map();
const cycles = {
  header: 8.2,
  'featured-project': 10.4,
  about: 7.1,
  stack: 11.8,
  stats: 9.6,
  languages: 10.1,
  contributions: 11,
  projects: 9.4,
  footer: 10.6,
};
const add = (id, name, width, height) => {
  const card = new Card(name, width, height, cycles[id] ?? 9.8);
  cards.set(id, card);
  return card;
};
const number = (value) => Number.isFinite(value) ? new Intl.NumberFormat('en-US').format(value) : '—';
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dateLabel = (day) => dates.format(new Date(day + 'T00:00:00Z'));
const duration = (days) => `${days} ${days === 1 ? 'day' : 'days'}`;
const sizes = data.languages;
const totalBytes = Object.values(sizes).reduce((total, size) => total + size, 0);
const languages = Object.entries(sizes).slice(0, 5).map(([name, size]) => [name, size / totalBytes]);
if (Object.keys(sizes).length > 5) languages.push(['Other', 1 - languages.reduce((sum, [, share]) => sum + share, 0)]);

const header = add('header', `${config.name}, ${config.role} at ${config.location}, @${config.username}. Animated mint portrait tracing.`, full, 414);
header.background.push(`
<defs>
  <clipPath id="portrait-window"><rect x="743" y="24" width="513" height="366" rx="12"/></clipPath>
  <pattern id="portrait-grid" width="27" height="27" patternUnits="userSpaceOnUse">
    <path d="M27 0H0V27" fill="none" stroke="var(--faint)" stroke-width=".8"/>
  </pattern>
</defs>
<rect x="743" y="24" width="513" height="366" rx="12" fill="var(--panel)"/>
<g clip-path="url(#portrait-window)">
  <rect x="743" y="24" width="513" height="366" fill="url(#portrait-grid)" opacity=".62"/>
  <circle cx="999" cy="206" r="145" fill="none" stroke="var(--faint)"/>
  <circle cx="999" cy="206" r="117" fill="none" stroke="var(--faint)" stroke-dasharray="2 7"/>
  <path d="M761 72V43h28m419 0h29v29m0 268v29h-29m-419 0h-28v-29" fill="none" stroke="var(--faint)"/>
</g>
<path d="M53 301H675" stroke="var(--faint)"/>
<circle cx="56" cy="67" r="4" fill="var(--tube)"/>`);
const photoMime = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[config.portrait.split('.').at(-1).toLowerCase()];
if (photoMime) {
  const photo = await readFile(file(config.portrait));
  header.background.push(`<image href="data:${photoMime};base64,${photo.toString('base64')}" x="809" y="33" width="381" height="357" class="portrait-photo" opacity=".86" clip-path="url(#portrait-window)" preserveAspectRatio="xMidYMid meet"/>`);
}
header.effects.push(`
.portrait-photo{animation:portrait-photo ${cycles.header}s ease-in-out infinite}
@keyframes portrait-photo{0%,43%{opacity:.09}68%,89%{opacity:.86}100%{opacity:.09}}`);
const portraitLines = Math.max(portrait.length - 1, 1);
for (const [i, d] of portrait.entries()) {
  const contour = i === 0 || i >= portrait.length - 5;
  header.tube(d, {
    xform: 'translate(809 33) scale(.907)',
    start: .32 + i / portraitLines * 2.92,
    duration: contour ? 1.08 : .76,
    width: contour ? 3.15 : 1.95,
    alpha: contour ? .97 : .73,
  });
}
header.tube('M761 72V43h28m419 0h29v29m0 268v29h-29m-419 0h-28v-29', { start: .1, duration: 1.05, width: 1.9, alpha: .78 });
header.tube('M53 301H675', { start: 1.15, duration: 1.9, width: 2, alpha: .78 });
header.text(`@${config.username}`, 72, 74, { size: 20, tone: 'soft', letter: 1, start: .12 });
header.text(config.name, 48, 208, { size: 146, heading: true, letter: -7, start: .45, duration: 1.1, reveal: true });
header.text(config.role, 56, 259, { size: 34, tone: 'quiet', heading: true, start: 1.16, duration: .94, reveal: true });
header.icon('pin', 54, 330, 25, 1.7, 1.8);
header.text(config.location, 92, 350, { size: 23, tone: 'quiet', start: 1.87, duration: .68, reveal: true });

const about = add('about', `About. ${config.about.map(item => item.text).join(' ')}`, full, 139 + 59 * config.about.length);
about.heading('About');
for (const [i, item] of config.about.entries()) {
  const y = 128 + i * 59;
  if (i === 0) about.background.push(`<rect x="37" y="${y - 28}" width="1206" height="51" rx="7" fill="var(--panel)"/>`);
  else about.background.push(`<path d="M55 ${y + 23}H1225" stroke="var(--faint)"/>`);
  about.tube(`M38 ${y - 16}v28`, { start: .55 + i * .35, duration: .56, width: 2.6, alpha: i ? .58 : 1 });
  about.text(item.label, 55, y + 2, { size: 20, tone: i === 0 ? 'soft' : 'quiet', start: .47 + i * .36, letter: 1 });
  about.text(item.text, 275, y + 2, { size: 27, heading: true, start: .61 + i * .37, duration: .8, reveal: true });
}

const stack = add('stack', `Stack. ${config.stack.map(item => item.name).join(', ')}.`, full, 111 + Math.ceil(config.stack.length / 8) * 105);
stack.heading('Stack');
for (const [i, tool] of config.stack.entries()) {
  const x = 52 + (i % 8) * 147;
  const y = 95 + Math.floor(i / 8) * 105;
  if (i % 8) stack.background.push(`<path d="M${x - 5} ${y}v85" stroke="var(--faint)"/>`);
  stack.tube(`M${x + 49} ${y + 81}h32`, { start: .48 + i * .22, duration: .65, width: 2.18 });
  stack.icon(tool.icon, x + 49, y + 5, 32, .28 + i * .22, 1.9);
  stack.text(tool.name, x + 65, y + 70, { size: 18, start: .49 + i * .22, anchor: 'middle' });
}

const statsItems = [
  ['Commits', data.stats.commits], ['Pull requests', data.stats.prs], ['Issues', data.stats.issues],
  ['Stars earned', data.stats.stars], ['Repositories', data.stats.repos],
];
const stats = add('stats', `Public stats. ${statsItems.map(([label, value]) => `${label}: ${value ?? 'unavailable'}`).join(', ')}.`, half, 412);
stats.heading('Public stats', 40);
stats.text('PAST YEAR · TOTAL STARS & REPOS', 40, 117, { size: 17, tone: 'quiet', start: .36, letter: .35 });
for (const [i, [label, value]] of statsItems.entries()) {
  const y = 161 + i * 51;
  stats.text(label, 40, y, { size: 23, start: .12 + i * .10 });
  stats.background.push(`<path d="M40 ${y + 15}H590" stroke="var(--faint)"/>`);
  stats.tube(`M40 ${y + 15}h38`, { start: .51 + i * .26, duration: .71, width: 2.2, alpha: .77 });
  stats.text(number(value), 589, y + 1, { size: 34, tone: 'soft', start: .59 + i * .28, duration: .63, anchor: 'end' });
}
if (data.stats.commits == null) stats.text('Commits pending authenticated refresh.', 40, 387, { size: 17, tone: 'quiet', start: .65 });

const langSummary = languages.map(([name, share]) => `${name} ${(100 * share).toFixed(1)}%`).join(', ');
const lang = add('languages', `Languages by bytes in public repositories. ${langSummary}`, half, 412);
lang.heading('Languages', 40);
lang.text('PUBLIC REPOSITORIES BY CODE SIZE', 40, 117, { size: 17, tone: 'quiet', start: .36, letter: .35 });
for (const [i, [name, share]] of languages.entries()) {
  const y = 160 + i * 41;
  lang.text(name, 40, y, { size: 20, start: .16 + i * .11 });
  lang.background.push(`<path d="M184 ${y - 5}h295" stroke="var(--faint)" stroke-width="6" stroke-linecap="round"/>`);
  if (share > 0) lang.tube(`M184 ${y - 5}h${(295 * share).toFixed(1)}`, { start: .39 + i * .19, duration: 1.5, width: 6.7 });
  lang.text(`${(100 * share).toFixed(1)}%`, 589, y, { size: 20, tone: 'quiet', start: .3 + i * .12, anchor: 'end' });
}
if (!languages.length) lang.text('No public language data.', 40, 166, { size: 21, tone: 'quiet', start: .8 });

const calendar = data.calendar;
const latest = calendar.at(-1)?.date;
const dayNumber = (date) => Date.parse(date + 'T00:00:00Z') / 86400000;
const startOfGraph = dayNumber(calendar[0].date) - new Date(calendar[0].date + 'T00:00:00Z').getUTCDay();
const total = calendar.reduce((sum, day) => sum + day.count, 0);
let longest = [], streak = [], ending = [];
for (const day of calendar) {
  if (!day.count) { streak = []; continue; }
  if (streak.length && dayNumber(day.date) - dayNumber(streak.at(-1).date) !== 1) streak = [];
  streak.push(day);
  if (streak.length > longest.length) longest = [...streak];
  ending = [...streak];
}
const current = ending.length && dayNumber(latest) - dayNumber(ending.at(-1).date) <= 1 ? ending : [];
const range = (days) => days.length ? `${dateLabel(days[0].date)} – ${dateLabel(days.at(-1).date)}` : '—';
const contrib = add('contributions', `Contributions. ${total} total. Current streak ${duration(current.length)}. Longest streak ${duration(longest.length)}.`, full, 342);
contrib.heading('Contributions');
contrib.text(`${dateLabel(calendar[0].date)}, ${calendar[0].date.slice(0, 4)} – ${dateLabel(latest)}, ${latest.slice(0, 4)}`, 816, 63, { anchor: 'end', size: 20, tone: 'quiet' });
const xFor = (day) => 55 + Math.floor((dayNumber(day.date) - startOfGraph) / 7) * 14.35;
const weeks = Map.groupBy(calendar, day => Math.floor((dayNumber(day.date) - startOfGraph) / 7));
const opacities = [.025, .26, .45, .67, .94];
const pulse = [];
let lastMonthWeek = -10;
for (const [week, days] of weeks) {
  const month = days.find(day => day.date.endsWith('-01'));
  if (month && week - lastMonthWeek >= 3) {
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(month.date + 'T00:00:00Z'));
    contrib.text(label, xFor(month), 119, { size: 16, tone: 'quiet', start: .18 + week * .021 });
    lastMonthWeek = week;
  }
  const tiles = days.map(day => {
    const x = xFor(day).toFixed(2);
    const y = 135 + ((dayNumber(day.date) - startOfGraph) % 7) * 19;
    if (day.count) pulse.push(`<rect x="${x}" y="${y}" width="11" height="14" rx="2"/>`);
    return `<rect x="${x}" y="${y}" width="11" height="14" rx="2" fill="var(--tube)" fill-opacity="${opacities[day.level]}" stroke="${day.level ? 'var(--tube)' : 'var(--faint)'}" stroke-width="1.15"/>`;
  });
  contrib.foreground.push(`<g class="${contrib.animation('fade', .34 + week * .047, .47)}">${tiles.join('')}</g>`);
}
if (pulse.length) {
  contrib.foreground.push(`<defs><linearGradient id="pulse"><stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient><mask id="pulse-cells" maskUnits="userSpaceOnUse" x="45" y="126" width="780" height="144"><g fill="white">${pulse.join('')}</g></mask></defs><g mask="url(#pulse-cells)"><rect class="pulse" x="0" y="130" width="83" height="140" fill="url(#pulse)"/></g>`);
}
if (longest.length) {
  contrib.tube(`M${xFor(longest[0])} 278H${xFor(longest.at(-1)) + 11}`, { start: 1.19, duration: .65, width: 3 });
  contrib.text(`Longest streak · ${range(longest)}`, 55, 308, { size: 17, tone: 'quiet', start: 1.44 });
}
contrib.background.push('<path d="M846 104V302" stroke="var(--faint)" stroke-width="2"/>');
for (const [i, [label, value]] of [
  ['Total contributions', total], ['Current streak', current.length], ['Longest streak', longest.length],
].entries()) {
  const y = 159 + i * 61;
  contrib.text(label, 876, y, { size: 21, start: .24 + i * .15 });
  contrib.text(number(value), 1207, y + 2, { size: 37, tone: 'soft', start: .35 + i * .1, anchor: 'end' });
  if (i > 0) contrib.text('d', 1223, y, { size: 17, tone: 'quiet', start: .41 + i * .13 });
}
if (current.length) contrib.text(range(current), 876, 242, { size: 15, tone: 'quiet', start: .62 });

add('projects', 'Projects', full, 108).heading('Projects');
if (config.featuredProject) {
  const { name, title, description, hardware } = config.featuredProject;
  const card = add('featured-project', `${name}. ${title}. ${description} ${hardware}. Animated gesture path, sensor data transfer and illustrative waveform.`, full, 308);
  const gesture = 'M755 191C786 215 802 150 828 136S863 175 898 117';
  const packet = 'M1045 139H1144';
  const signal = 'M955 218H973Q981 218 986 210L997 192Q1005 179 1012 199L1027 232Q1032 244 1041 223L1057 198Q1062 190 1068 202L1082 219H1100L1111 210 1123 194Q1128 184 1134 198L1145 228Q1150 245 1160 227L1171 208Q1176 201 1182 211L1190 219H1227';
  const pins = x => Array.from({ length: 5 }, (_, i) =>
    `<circle cx="${x}" cy="${122 + i * 8}" r="1.25" fill="var(--quiet)"/>`).join('');
  card.background.push(`
<defs>
  <pattern id="signal-grid" width="20" height="20" patternUnits="userSpaceOnUse">
    <path d="M20 0H0V20" fill="none" stroke="var(--faint)" stroke-width=".75"/>
  </pattern>
  <clipPath id="signal-window"><rect x="724" y="22" width="534" height="264" rx="12"/></clipPath>
</defs>
<rect x="724" y="22" width="534" height="264" rx="12" fill="var(--panel)"/>
<rect x="724" y="22" width="534" height="264" fill="url(#signal-grid)" opacity=".58" clip-path="url(#signal-window)"/>
<path d="M930 51V252 M954 218H1227 M46 233H659" fill="none" stroke="var(--faint)"/>
<path d="${gesture}" fill="none" stroke="var(--tube)" opacity=".34" stroke-dasharray="2 5"/>
<circle cx="755" cy="191" r="3" fill="var(--tube)" opacity=".75"/>
<circle cx="898" cy="117" r="3" fill="var(--tube)" opacity=".75"/>
<rect x="955" y="110" width="89" height="56" rx="6" fill="var(--bg)" stroke="var(--tube)" stroke-opacity=".62"/>
${pins(963)}${pins(1036)}
<rect x="989" y="126" width="23" height="23" rx="2" fill="var(--faint)" stroke="var(--tube)"/>
<path d="M976 121h10m31 0h7m-48 33h10m31 0h7" stroke="var(--quiet)" opacity=".72"/>
<rect x="1145" y="110" width="82" height="56" rx="6" fill="var(--bg)" stroke="var(--tube)" stroke-opacity=".62"/>
${pins(1153)}${pins(1219)}
<rect x="1168" y="117" width="36" height="21" rx="2" fill="var(--faint)" stroke="var(--tube)"/>
<path d="M1172 143v11h6v-10h5v10h5v-10h5v10h6" fill="none" stroke="var(--tube)" stroke-opacity=".75"/>
<path d="${packet}m-9 -4 9 4-9 4" fill="none" stroke="var(--tube)" stroke-opacity=".58"/>
<path d="${signal}" fill="none" stroke="var(--tube)" stroke-width="1.6" opacity=".63" stroke-linecap="round"/>
`);
  card.effects.push(`
.gesture-trace{animation:gesture-trace 5.2s cubic-bezier(.35,.04,.3,1) infinite}
.motion-sensor{offset-path:path("${gesture}");offset-anchor:0 0;offset-rotate:0deg;animation:gesture-marker 5.2s cubic-bezier(.35,.04,.3,1) infinite}
.motion-packet{offset-path:path("${packet}");offset-anchor:center;offset-rotate:0deg;animation:data-packet 5.2s ease-in-out infinite}
.signal-trace{animation:signal-trace 5.2s linear infinite}
@keyframes gesture-trace{0%,8%{stroke-dashoffset:1;opacity:0}10%{opacity:1}46%,65%{stroke-dashoffset:0;opacity:1}80%,100%{stroke-dashoffset:0;opacity:0}}
@keyframes gesture-marker{0%,8%{offset-distance:0%;opacity:0}12%{opacity:1}46%,65%{offset-distance:100%;opacity:1}80%,100%{offset-distance:100%;opacity:0}}
@keyframes data-packet{0%,36%{offset-distance:0%;opacity:0}40%{opacity:1}64%{opacity:1}68%,100%{offset-distance:100%;opacity:0}}
@keyframes signal-trace{0%,44%{stroke-dashoffset:1;opacity:0}46%{opacity:1}84%,91%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}`);
  card.foreground.push(`
<g class="motion-only">
  <path class="tube gesture-trace" d="${gesture}" pathLength="1" stroke="var(--tube)" stroke-width="2.5"/>
  <g class="motion-sensor">
    <circle r="10" fill="var(--panel)" stroke="var(--tube)" stroke-opacity=".7"/>
    <rect x="-5" y="-4" width="10" height="8" rx="1.2" fill="var(--tube)"/>
    <rect x="-2" y="-2" width="4" height="4" rx=".45" fill="var(--bg)"/>
  </g>
  <circle class="motion-packet" r="3.1" fill="var(--text)"/>
  <path class="tube signal-trace" d="${signal}" pathLength="1" stroke="var(--soft)" stroke-width="2.15"/>
</g>`);
  card.text('FEATURED RESEARCH', 49, 57, { size: 16, tone: 'soft', start: .08, letter: 2 });
  card.text(name, 44, 139, { size: 82, heading: true, letter: -3.4, start: .16 });
  card.text(title, 48, 179, { size: 31, tone: 'soft', heading: true, start: .25 });
  card.text(description, 48, 214, { size: 25, tone: 'quiet', heading: true, start: .32 });
  card.text(hardware, 48, 270, { size: 21, tone: 'quiet', start: .43 });
  card.text('AIRGESTURE', 747, 66, { size: 14, tone: 'soft', start: .12, letter: .7 });
  card.text('MPU6050', 999, 96, { size: 17, anchor: 'middle', start: .17 });
  card.text('ESP32', 1186, 96, { size: 17, anchor: 'middle', start: .21 });
  card.text('MOTION DATA', 1094, 126, { size: 11, anchor: 'middle', tone: 'quiet', start: .25 });
  card.text('ILLUSTRATIVE SIGNAL', 955, 259, { size: 12, tone: 'quiet', start: .3, letter: .45 });
  card.tube('M1198 55h25m-7 -7l7 7 -7 7', { start: .5, duration: .42, width: 1.5 });
}

for (const [i, project] of config.projects.entries()) {
  const card = add(`project-${i + 1}`, `${project.name}. ${project.description.join(' ')} ${project.tag}.`, half, 195);
  const t = .2 + i * .19;
  card.background.push('<path d="M43 151H587" stroke="var(--faint)"/>');
  card.tube('M43 151H587', { start: t + .3, duration: 1.39, width: 2, alpha: .68 });
  card.icon('repository', 40, 35, 33, t + .25, 2);
  card.text(project.name, 93, 62, { size: 32, heading: true, start: t + .55, duration: .82, reveal: true });
  for (const [j, line] of project.description.entries()) {
    card.text(line, 43, 104 + j * 28, { size: 22, start: t + .8 + j * .2 });
  }
  card.text(project.tag, 43, 177, { size: 17, tone: 'soft', letter: .7, start: t + 1.2 });
  card.tube('M552 54h24m-10 -10l10 10 -10 10', { start: t + .75, duration: .55, width: 1.7 });
}

const linkWidth = config.links.length > 2 ? 303 : half;
for (const [i, link] of config.links.entries()) {
  const card = add(`link-${i + 1}`, link.name, linkWidth, 99);
  card.tube(`M${linkWidth - 62} 49h22m-7 -7l7 7 -7 7`, { start: .16 + i * .11, duration: .6, width: 1.55 });
  card.tube(`M35 76H${linkWidth - 36}`, { start: .34 + i * .18, duration: 1.18, width: 2, alpha: .62 });
  card.icon(link.icon, 36, 35, 29, .55 + i * .23, 1.8);
  card.text(link.name, 83, 59, { size: 25, heading: true, start: .95 + i * .23 });
}

const footer = add('footer', `${config.footer}. Updated ${data.updated}.`, full, 116);
footer.tube('M52 87h87', { start: .45, duration: 1.1, width: 2.4 });
footer.text(config.footer, 51, 73, { size: 33, heading: true, start: .2, duration: 1.2, reveal: true });
const printedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(data.updated + 'T00:00:00Z'));
footer.text(`Stats updated ${printedDate}`, 1227, 72, { size: 19, tone: 'quiet', anchor: 'end', start: .22 });

await mkdir(file('./cards/'), { recursive: true });
await Promise.all([...cards].map(async ([id, card]) => {
  await card.prepare();
  await writeFile(file(`./cards/${id}-dark.svg`), card.svg());
}));
await writeDocuments(config, cards);
console.log(`Rendered ${cards.size} SVGs, README.md and preview.html.`);
