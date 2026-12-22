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
const add = (id, name, width, height) => {
  const card = new Card(name, width, height);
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

const header = add('header', `${config.name}, ${config.role} at ${config.location}, @${config.username}`, full, 414);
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
  <path d="M761 72V43h28m419 0h29v29m0 268v29h-29m-419 0h-28v-29" fill="none" stroke="var(--tube)" stroke-opacity=".54"/>
</g>
<path d="M53 301H675" stroke="var(--faint)"/>
<circle cx="56" cy="67" r="4" fill="var(--tube)"/>`);
const photoMime = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[config.portrait.split('.').at(-1).toLowerCase()];
if (photoMime) {
  const photo = await readFile(file(config.portrait));
  header.background.push(`<image href="data:${photoMime};base64,${photo.toString('base64')}" x="809" y="33" width="381" height="357" opacity=".91" clip-path="url(#portrait-window)" preserveAspectRatio="xMidYMid meet"/>`);
}
for (const [i, d] of portrait.entries()) {
  const contour = i === 0 || i >= portrait.length - 4;
  header.tube(d, {
    xform: 'translate(809 33) scale(.907)',
    start: .25 + i * .035,
    duration: 1.15,
    width: contour ? 1.6 : 1,
    alpha: photoMime ? (contour ? .47 : .15) : .95,
  });
}
header.text(`@${config.username}`, 72, 74, { size: 20, tone: 'soft', letter: 1, start: .06 });
header.text(config.name, 48, 208, { size: 146, heading: true, letter: -7, start: .13, duration: .62 });
header.text(config.role, 56, 259, { size: 34, tone: 'quiet', heading: true, start: .25 });
header.icon('pin', 54, 330, 25, .34, 1.5);
header.text(config.location, 92, 350, { size: 23, tone: 'quiet', start: .4 });

const about = add('about', `About. ${config.about.map(item => item.text).join(' ')}`, full, 139 + 59 * config.about.length);
about.heading('About');
for (const [i, item] of config.about.entries()) {
  const y = 128 + i * 59;
  if (i === 0) about.background.push(`<rect x="37" y="${y - 31}" width="1206" height="54" rx="7" fill="var(--panel)"/><path d="M38 ${y - 24}v40" stroke="var(--tube)" stroke-width="2"/>`);
  else about.background.push(`<path d="M55 ${y + 23}H1225" stroke="var(--faint)"/>`);
  about.text(item.label, 55, y + 2, { size: 20, tone: i === 0 ? 'soft' : 'quiet', start: .12 + i * .08, letter: 1 });
  about.text(item.text, 275, y + 2, { size: 27, heading: true, start: .19 + i * .08 });
}

const stack = add('stack', `Stack. ${config.stack.map(item => item.name).join(', ')}.`, full, 111 + Math.ceil(config.stack.length / 8) * 105);
stack.heading('Stack');
for (const [i, tool] of config.stack.entries()) {
  const x = 52 + (i % 8) * 147;
  const y = 95 + Math.floor(i / 8) * 105;
  if (i % 8) stack.background.push(`<path d="M${x - 5} ${y}v85" stroke="var(--faint)"/>`);
  stack.icon(tool.icon, x + 49, y + 5, 32, .15 + i * .085, 1.55);
  stack.text(tool.name, x + 65, y + 70, { size: 18, start: .26 + i * .085, anchor: 'middle' });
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
  stats.text(number(value), 589, y + 1, { size: 34, tone: 'soft', start: .24 + i * .09, anchor: 'end' });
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
  if (share > 0) lang.tube(`M184 ${y - 5}h${(295 * share).toFixed(1)}`, { start: .23 + i * .12, duration: 1.2, width: 5.5 });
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
  contrib.foreground.push(`<g class="${contrib.animation('fade', .17 + week * .023, .40)}">${tiles.join('')}</g>`);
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
  const card = add('featured-project', `${name}. ${title}. ${description} ${hardware}.`, full, 308);
  const signal = 'M752 203C781 204 791 186 808 184S842 219 865 200 876 117 904 124 929 224 956 208 975 147 1000 145 1022 177 1044 173 1061 105 1091 106 1119 171 1140 164 1173 137 1200 149';
  card.background.push(`
<defs>
  <pattern id="signal-grid" width="24" height="24" patternUnits="userSpaceOnUse">
    <path d="M24 0H0V24" fill="none" stroke="var(--faint)" stroke-width=".8"/>
  </pattern>
  <clipPath id="signal-window"><rect x="724" y="22" width="534" height="264" rx="12"/></clipPath>
</defs>
<rect x="724" y="22" width="534" height="264" rx="12" fill="var(--panel)"/>
<rect x="724" y="22" width="534" height="264" fill="url(#signal-grid)" opacity=".7" clip-path="url(#signal-window)"/>
<path d="M750 166H1220 M750 227H1220 M750 104H1220" fill="none" stroke="var(--faint)"/>
<path d="${signal}" fill="none" stroke="var(--tube)" stroke-width="1.3" opacity=".31"/>
<path d="M46 233H659" stroke="var(--faint)"/>`);
  card.tube(signal, { start: .27, duration: 1.9, width: 2.4 });
  card.effects.push('.signal-point{offset-path:path("' + signal + '");animation:trace-signal 6s cubic-bezier(.35,0,.3,1) infinite}');
  card.effects.push('@keyframes trace-signal{0%,13%{offset-distance:0%;opacity:0}20%{opacity:1}65%{opacity:1}76%,100%{offset-distance:100%;opacity:0}}');
  card.foreground.push('<circle class="signal-point motion-only" r="4.3" fill="var(--text)"/>');
  card.text('FEATURED RESEARCH', 49, 57, { size: 16, tone: 'soft', start: .08, letter: 2 });
  card.text(name, 44, 139, { size: 82, heading: true, letter: -3.4, start: .16 });
  card.text(title, 48, 179, { size: 31, tone: 'soft', heading: true, start: .25 });
  card.text(description, 48, 214, { size: 25, tone: 'quiet', heading: true, start: .32 });
  card.text(hardware, 48, 270, { size: 21, tone: 'quiet', start: .43 });
  card.text('MOTION SIGNAL · ILLUSTRATION', 751, 259, { size: 15, tone: 'quiet', start: .37, letter: .65 });
  card.tube('M1173 56h43m-11 -11l11 11 -11 11', { start: .5, duration: .42, width: 1.8 });
}

for (const [i, project] of config.projects.entries()) {
  const card = add(`project-${i + 1}`, `${project.name}. ${project.description.join(' ')} ${project.tag}.`, half, 195);
  const t = .2 + i * .19;
  card.background.push('<path d="M43 151H587" stroke="var(--faint)"/>');
  card.icon('repository', 40, 35, 33, t + .25, 2);
  card.text(project.name, 93, 62, { size: 32, heading: true, start: t + .55 });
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
  card.icon(link.icon, 36, 35, 29, .55 + i * .23, 1.55);
  card.text(link.name, 83, 59, { size: 25, heading: true, start: .95 + i * .23 });
}

const footer = add('footer', `${config.footer}. Updated ${data.updated}.`, full, 116);
footer.text(config.footer, 51, 73, { size: 33, heading: true, start: .13 });
const printedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(data.updated + 'T00:00:00Z'));
footer.text(`Stats updated ${printedDate}`, 1227, 72, { size: 19, tone: 'quiet', anchor: 'end', start: .22 });

await mkdir(file('./cards/'), { recursive: true });
await Promise.all([...cards].map(async ([id, card]) => {
  await card.prepare();
  await writeFile(file(`./cards/${id}-dark.svg`), card.svg());
}));
await writeDocuments(config, cards);
console.log(`Rendered ${cards.size} SVGs, README.md and preview.html.`);
